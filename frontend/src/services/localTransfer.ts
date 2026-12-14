import { safeName } from './archiveService';

export const TRANSFER_LIMIT = 256 * 1024 * 1024;
const BLOCK = 16384;
const MAX_CODE = 16384;
const invalid = () => new Error('Código o datos no válidos. Comprueba que correspondan a esta sesión.');

export interface FileInfo { name:string; size:number }
export function readManifest(input:unknown):FileInfo[] {
  if (!Array.isArray(input) || !input.length || input.length>20) throw invalid();
  let total = 0;
  return input.map(entry=>{
    if (!entry || typeof entry.name!=='string' || !entry.name || entry.name.length>255 ||
        !Number.isSafeInteger(entry.size) || entry.size<0) throw invalid();
    total += entry.size;
    if (total>TRANSFER_LIMIT) throw new Error('El envío supera los 256 MB.');
    return {name:safeName(entry.name),size:entry.size};
  });
}

export async function encodeSignal(description:RTCSessionDescriptionInit) {
  const bytes = new TextEncoder().encode(JSON.stringify(description));
  if (bytes.length>MAX_CODE) throw invalid();
  if (typeof CompressionStream==='undefined') return 'VX1.'+btoa(String.fromCharCode(...bytes));
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  const buffer = await new Response(stream).arrayBuffer();
  return 'VXG.'+btoa(String.fromCharCode(...new Uint8Array(buffer)));
}

export async function decodeSignal(input:string,type:'offer'|'answer'):Promise<RTCSessionDescriptionInit> {
  const code = input.replace(/\s/g,'');
  if (code.length>MAX_CODE*2 || !/^VX[1G]\./.test(code)) throw invalid();
  const bytes = Uint8Array.from(atob(code.slice(4)),c=>c.charCodeAt(0));
  let text = '';
  if (code.startsWith('VXG.')) {
    if (typeof DecompressionStream==='undefined') throw new Error('Este navegador necesita actualizarse para leer el código.');
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const decoder = new TextDecoder();
    let length = 0;
    for (;;) {
      const {value,done} = await reader.read();
      if (done) break;
      length += value.length;
      if (length>MAX_CODE) { await reader.cancel(); throw invalid(); }
      text += decoder.decode(value,{stream:true});
    }
    text += decoder.decode();
  } else text = new TextDecoder().decode(bytes);
  const signal = JSON.parse(text);
  if (signal?.type!==type || typeof signal.sdp!=='string' || signal.sdp.length>MAX_CODE) throw invalid();
  const lines:string[] = signal.sdp.split(/\r?\n/);
  const media = lines.filter(s=>s.startsWith('m='));
  const candidates = lines.filter(s=>s.startsWith('a=candidate:'));
  if (media.length!==1 || !media[0].startsWith('m=application ') || !candidates.length ||
      candidates.some(s=>!s.includes(' typ host')) || !lines.some(s=>s.startsWith('a=fingerprint:sha-256 '))) throw invalid();
  return {type,sdp:signal.sdp};
}

async function gather(peer:RTCPeerConnection, description:RTCSessionDescriptionInit) {
  await peer.setLocalDescription(description);
  if (peer.iceGatheringState!=='complete') await new Promise<void>(resolve=>{
    const done = () => {
      clearTimeout(timeout);
      peer.removeEventListener('icegatheringstatechange',check);
      resolve();
    };
    const check = () => { if (peer.iceGatheringState==='complete') done(); };
    const timeout = setTimeout(done,6000);
    peer.addEventListener('icegatheringstatechange',check);
  });
  const local = peer.localDescription;
  if (!local?.sdp.includes('a=candidate:')) throw new Error('No hay una ruta local disponible. Comprueba la red y los permisos.');
  return encodeSignal({type:local.type,sdp:local.sdp});
}

export async function verification(local:string,remote:string) {
  const prints = [local,remote].map(sdp=>{
    const fingerprints = sdp.split(/\r?\n/).filter(line=>line.startsWith('a=fingerprint:'));
    const fingerprint = fingerprints[0]?.match(/^a=fingerprint:sha-256 ((?:[\da-f]{2}:){31}[\da-f]{2})$/i)?.[1];
    if (!fingerprint || fingerprints.length!==1) throw invalid();
    return fingerprint.toUpperCase();
  });
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(prints.sort().join('|')));
  return Array.from(new Uint8Array(digest,0,4),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
}

export type TransferState = 'pairing'|'ready'|'pending'|'incoming'|'sending'|'receiving'|'sent'|'received'|'declined';
export interface TransferUpdate {
  state:TransferState;
  files:FileInfo[];
  bytes:number;
  received:Blob[];
  pin:string;
}

// One ordered, reliable data channel. File bytes are accepted only after consent.
export class LocalTransfer {
  private peer = new RTCPeerConnection({iceServers:[]});
  private channel?:RTCDataChannel;
  private closed = false;
  private state:TransferState = 'pairing';
  private files:FileInfo[] = [];
  private source:File[] = [];
  private received:Blob[] = [];
  private parts:ArrayBuffer[] = [];
  private offset = 0;
  private bytes = 0;
  private pin = '';
  private lastUpdate = 0;
  private timeout?:ReturnType<typeof setTimeout>;

  constructor(private update:(value:TransferUpdate)=>void,private fail:(message:string)=>void) {
    this.peer.onconnectionstatechange = () => {
      if (['failed','disconnected','closed'].includes(this.peer.connectionState)) this.abort('Se perdió la conexión. Vuelve a enlazar los equipos.');
    };
  }
  private notify(state:TransferState) {
    if (this.closed) return;
    this.state = state;
    this.update({state,files:this.files,received:this.received,bytes:this.bytes,pin:this.pin});
  }
  private progress(length:number) {
    this.bytes += length;
    if (performance.now()-this.lastUpdate>100) {
      this.lastUpdate=performance.now();
      this.notify(this.state);
    }
  }
  private connecting() {
    if (this.closed || this.channel?.readyState==='open') return;
    this.timeout = setTimeout(()=>this.abort('No se pudo conectar. Usa la misma red sin aislamiento entre clientes y vuelve a empezar.'),90000);
  }
  async create() {
    this.attach(this.peer.createDataChannel('velyxora-files-v1'));
    return gather(this.peer,await this.peer.createOffer());
  }
  async answer(code:string) {
    const offer = await decodeSignal(code,'offer');
    this.peer.ondatachannel = event=>this.attach(event.channel);
    await this.peer.setRemoteDescription(offer);
    const local = await this.peer.createAnswer();
    this.pin = await verification(local.sdp!,offer.sdp!);
    const answer = await gather(this.peer,local);
    this.connecting();
    return answer;
  }
  async finish(code:string) {
    const remote = await decodeSignal(code,'answer');
    this.pin = await verification(this.peer.localDescription!.sdp,remote.sdp!);
    await this.peer.setRemoteDescription(remote);
    this.connecting();
  }
  private attach(channel:RTCDataChannel) {
    if (this.channel || channel.label!=='velyxora-files-v1') { channel.close(); return; }
    this.channel = channel;
    channel.binaryType = 'arraybuffer';
    channel.bufferedAmountLowThreshold = 256*1024;
    channel.onclose = () => this.abort('El otro dispositivo cerró la sesión.');
    channel.onerror = () => this.abort('No se pudo mantener el canal de datos.');
    const open = () => {
      clearTimeout(this.timeout);
      if (!this.pin) this.abort('No se pudo verificar el enlace.');
      else this.notify('ready');
    };
    if (channel.readyState==='open') open();
    else channel.onopen = open;
    channel.onmessage = event=>{
      try { this.read(event.data); }
      catch { this.abort('Datos inesperados. Se cerró el enlace.'); }
    };
  }
  private control(action:string, files?:FileInfo[]) {
    if (this.channel?.readyState!=='open') throw invalid();
    this.channel.send(JSON.stringify({action,files}));
  }
  private resetFiles(files:FileInfo[]) {
    this.files=files; this.bytes=0; this.received=[]; this.parts=[]; this.offset=0;
  }
  offer(files:File[]) {
    if (!['ready','sent','received','declined'].includes(this.state)) throw invalid();
    this.resetFiles(readManifest(files));
    this.source=files;
    this.control('offer',this.files);
    this.notify('pending');
  }
  respond(accept:boolean) {
    if (this.state!=='incoming') return;
    this.control(accept ? 'accept' : 'decline');
    this.notify(accept ? 'receiving' : 'declined');
  }
  private read(data:unknown) {
    if (data instanceof ArrayBuffer) {
      const file = this.files[this.received.length];
      if (this.state!=='receiving' || !file || !data.byteLength || data.byteLength>BLOCK ||
          this.offset+data.byteLength>file.size) throw invalid();
      this.parts.push(data); this.offset+=data.byteLength; this.progress(data.byteLength);
      return;
    }
    if (typeof data!=='string' || data.length>32768) throw invalid();
    const {action,files} = JSON.parse(data);
    if (action==='offer' && ['ready','declined','sent'].includes(this.state)) {
      this.resetFiles(readManifest(files)); this.notify('incoming');
    } else if (action==='accept' && this.state==='pending') {
      this.notify('sending');
      void this.send().catch(()=>this.abort('No se pudo leer o enviar el archivo.'));
    } else if (action==='decline' && this.state==='pending') {
      this.source=[]; this.notify('declined');
    } else if (action==='end' && this.state==='receiving') {
      if (this.files[this.received.length]?.size!==this.offset) throw invalid();
      this.received.push(new Blob(this.parts,{type:'application/octet-stream'}));
      this.parts=[]; this.offset=0;
      if (this.received.length===this.files.length) {
        this.notify('received'); this.control('complete');
      }
    } else if (action==='complete' && this.state==='sending' && this.bytes===this.files.reduce((n,f)=>n+f.size,0)) {
      this.source=[]; this.notify('sent');
    } else throw invalid();
  }
  private async send() {
    const channel = this.channel!;
    for (const file of this.source) {
      for (let i=0;i<file.size;i+=BLOCK) {
        if (channel.bufferedAmount>1024*1024) await new Promise<void>((resolve,reject)=>{
          const cleanup = () => {
            channel.removeEventListener('bufferedamountlow',resume);
            channel.removeEventListener('close',cancel);
          };
          const resume = () => { cleanup(); resolve(); };
          const cancel = () => { cleanup(); reject(invalid()); };
          channel.addEventListener('bufferedamountlow',resume);
          channel.addEventListener('close',cancel);
        });
        const block = await file.slice(i,i+BLOCK).arrayBuffer();
        channel.send(block);
        this.progress(block.byteLength);
      }
      this.control('end');
    }
  }
  private abort(message:string) {
    if (this.closed) return;
    this.close();
    this.fail(message);
  }
  close() {
    this.closed=true;
    clearTimeout(this.timeout);
    this.channel?.close(); this.peer.close();
    this.parts=[]; this.source=[];
  }
}
