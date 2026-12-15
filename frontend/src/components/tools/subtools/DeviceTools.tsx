import React, { useEffect, useRef, useState } from 'react';
import { ToolPanel } from '../workspace/ToolWorkspace';
import { workspaceButton as button } from '../workspace/workspaceStyles';
import NetworkTools from './NetworkTools';
import DiskHealth from './DiskHealth';

const unavailable = 'Función no disponible en este navegador. Comprueba que usas HTTPS y un dispositivo compatible.';
function reason(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') return 'Acceso denegado. Revisa los permisos del sitio y del sistema.';
    if (error.name === 'NotFoundError') return 'Sin dispositivo compatible o selección cancelada.';
    if (error.name === 'NotReadableError') return 'El dispositivo está ocupado o no admite lectura.';
    if (error.name === 'QuotaExceededError') return 'No hay suficiente espacio disponible.';
  }
  return 'No se pudo completar la prueba. Revisa la conexión y los permisos.';
}

function Capture({camera}:{camera:boolean}) {
  const video = useRef<HTMLVideoElement>(null);
  const meter = useRef<HTMLMeterElement>(null);
  const release = useRef(()=>{});
  const [status,setStatus] = useState('');
  const [active,setActive] = useState(false);
  const [source,setSource] = useState('');
  const [sources,setSources] = useState<MediaDeviceInfo[]>([]);
  useEffect(()=>()=>release.current(),[]);
  function stop() {
    release.current();
    setActive(false);
    setStatus('Prueba detenida.');
  }
  async function start() {
    let cancelled=false, frame=0;
    let stream:MediaStream|undefined, audio:AudioContext|undefined;
    release.current=()=>{
      cancelled=true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach(track=>track.stop());
      if (audio) void audio.close();
      if (video.current) video.current.srcObject=null;
      if (meter.current) meter.current.value=0;
    };
    setActive(true);
    setStatus('Esperando permiso…');
    try {
      if (!camera) {
        audio=new AudioContext();
        await audio.resume();
        if (cancelled) return;
      }
      const constraints=source ? {deviceId:{exact:source}} : true;
      stream=await navigator.mediaDevices.getUserMedia(camera ? {video:constraints} : {audio:constraints});
      if (cancelled) { stream.getTracks().forEach(t=>t.stop()); return; }
      const track=stream.getTracks()[0];
      track.onended=()=>{if (!cancelled) stop();};
      const {width,height,sampleRate}=track.getSettings();
      setStatus([track.label, width && height ? `${width} × ${height}` : sampleRate ? `${sampleRate} Hz` : 'En uso'].join(' · '));
      if (video.current) video.current.srcObject=stream;
      if (audio) {
        const analyser=audio.createAnalyser();
        audio.createMediaStreamSource(stream).connect(analyser);
        const samples=new Float32Array(analyser.fftSize);
        const update=()=>{
          analyser.getFloatTimeDomainData(samples);
          const rms=Math.sqrt(samples.reduce((sum,v)=>sum+v*v,0)/samples.length);
          if (meter.current) meter.current.value=Math.max(-60,20*Math.log10(rms));
          frame=requestAnimationFrame(update);
        };
        update();
      }
      const devices=await navigator.mediaDevices.enumerateDevices();
      if (!cancelled) {
        setSources(devices.filter(d=>d.kind===(camera?'videoinput':'audioinput') && d.deviceId));
        setSource(track.getSettings().deviceId || '');
      }
    } catch(error) { if (!cancelled) { stop(); setStatus(reason(error)); } }
  }
  if (!navigator.mediaDevices?.getUserMedia || (!camera && !window.AudioContext)) return <p>{unavailable}</p>;
  return <ToolPanel title={camera?'Vista en directo':'Nivel de entrada · −60 a 0 dBFS'} description="Solo con tu permiso. No se graba ni se envía nada. Detén la prueba antes de cambiar de dispositivo.">
    <div className="space-y-4">
      {camera ? <video ref={video} autoPlay playsInline muted className="aspect-video max-h-[50vh] w-full rounded-xl bg-black"/> :
        <meter ref={meter} aria-label="Nivel del micrófono" min={-60} max={0} value={-60} className="h-10 w-full"/>}
      {!!sources.length && <select aria-label="Dispositivo" className="w-full rounded-lg bg-slate-900 p-2" value={source} disabled={active} onChange={e=>setSource(e.target.value)}>
        <option value="">Predeterminado</option>
        {sources.map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label || `Entrada ${i+1}`}</option>)}
      </select>}
      <button className={active?button.secondary:button.primary} onClick={active?stop:start}>{active?'Detener':camera?'Activar cámara':'Activar micrófono'}</button>
      <p role="status" className="break-words">{status}</p>
    </div>
  </ToolPanel>;
}

function Speakers() {
  const context=useRef<AudioContext|null>(null);
  const [status,setStatus]=useState('');
  useEffect(()=>()=>{ void context.current?.close(); },[]);
  async function tone(side:number) {
    try {
      const audio=context.current ??= new AudioContext();
      await audio.resume();
      const oscillator=audio.createOscillator(), gain=audio.createGain(), pan=audio.createStereoPanner();
      pan.pan.value=side;
      const t=audio.currentTime;
      gain.gain.setValueAtTime(0,t).linearRampToValueAtTime(.06,t+.03).linearRampToValueAtTime(0,t+.7);
      oscillator.connect(gain).connect(pan).connect(audio.destination);
      oscillator.start(t); oscillator.stop(t+.7);
      setStatus(`Último tono: ${side<0?'izquierda':'derecha'} · 440 Hz`);
    } catch { setStatus(unavailable); }
  }
  return <ToolPanel title="Salida de audio del sistema" description="Baja el volumen antes de empezar. En mono se escuchan ambos tonos por igual.">
    <div className="flex flex-wrap gap-3">{['Izquierdo','Derecho'].map((s,i)=><button key={s} className={button.primary} onClick={()=>void tone(i?1:-1)}>{s}</button>)}</div>
    <p role="status">{status}</p>
  </ToolPanel>;
}

function InputTest() {
  const [key,setKey]=useState('—'), [pointer,setPointer]=useState('—');
  return <ToolPanel title="Zona de prueba" description="Toca o enfoca la zona y pulsa una tecla. Solo se muestra el último evento; evita escribir contraseñas. El sistema puede reservar algunos atajos.">
    <div tabIndex={0} className="grid min-h-56 touch-none place-content-center gap-3 rounded-xl border border-dashed border-slate-500 bg-black/25 p-3 text-center font-mono focus:ring-2 focus:ring-cyan-400"
      onKeyDown={e=>{if (!e.ctrlKey && !e.metaKey && e.key!=='Tab') e.preventDefault(); setKey(e.code || e.key);}}
      onContextMenu={e=>e.preventDefault()} onPointerDown={e=>{e.currentTarget.focus();setPointer(`${e.pointerType} · botón ${e.button}`);}}
      onPointerMove={e=>setPointer(`${e.pointerType} · ${Math.round(e.nativeEvent.offsetX)}, ${Math.round(e.nativeEvent.offsetY)} · botones ${e.buttons}`)}
      onWheel={e=>setPointer(`Rueda · ${Math.round(e.deltaY)}`)}>
      <p>Tecla: {key}</p><p>{pointer}</p>
    </div>
  </ToolPanel>;
}

function Gamepads() {
  const [pads,setPads]=useState<Gamepad[]>([]);
  const [error,setError]=useState('');
  useEffect(()=>{
    const timer=setInterval(()=>{
      try { setPads(Array.from(navigator.getGamepads()).filter((pad):pad is Gamepad=>!!pad)); }
      catch { clearInterval(timer); setError(unavailable); }
    },80);
    return ()=>clearInterval(timer);
  },[]);
  return <ToolPanel title="Entradas del mando" description="Conecta un mando y pulsa un botón con esta pestaña activa.">
    {!pads.length && <p>{error || 'Esperando un mando…'}</p>}
    {pads.map(p=><div className="space-y-3 break-words" key={p.index}>
      <strong>{p.id}</strong>
      <div className="flex flex-wrap gap-2">{p.buttons.map((b,i)=><span key={i} className={`rounded p-2 ${b.pressed?'bg-cyan-300 text-black':'bg-slate-800'}`}>B{i} · {b.value.toFixed(2)}</span>)}</div>
      {p.axes.map((v,i)=><label key={i} className="flex gap-2">Eje {i}<meter className="min-w-0 flex-1" min={-1} max={1} value={v}/>{v.toFixed(2)}</label>)}
    </div>)}
  </ToolPanel>;
}

function Display() {
  const colors=['#fff','#000','#f00','#0f0','#00f','#888'];
  const [index,setIndex]=useState(0);
  const surface=useRef<HTMLButtonElement>(null);
  return <ToolPanel title={`${screen.width} × ${screen.height} píxeles CSS · escala ${window.devicePixelRatio}`} description="Toca el fondo para cambiar de color. Busca puntos fijos o manchas. Usa Esc o el gesto del sistema para salir de pantalla completa.">
    <button ref={surface} aria-label="Siguiente color" className="aspect-video w-full" style={{background:colors[index]}} onClick={()=>setIndex((index+1)%colors.length)}/>
    <div className="flex flex-wrap gap-2">{['Blanco','Negro','Rojo','Verde','Azul','Gris'].map((c,i)=><button key={c} className={button.secondary} aria-pressed={i===index} onClick={()=>setIndex(i)}>{c}</button>)}
    {document.fullscreenEnabled && <button className={button.primary} onClick={()=>void surface.current?.requestFullscreen().catch(()=>alert(unavailable))}>Pantalla completa</button>}</div>
  </ToolPanel>;
}

async function storageTest() {
  const root=await navigator.storage.getDirectory();
  const name=`vx-test-${crypto.randomUUID()}`;
  const data=new Uint8Array(1024*1024);
  for (let i=0;i<data.length;i+=65536) crypto.getRandomValues(data.subarray(i,i+65536));
  const file=await root.getFileHandle(name,{create:true});
  try {
    const out=await file.createWritable();
    const start=performance.now();
    try { await out.write(data); await out.close(); }
    catch (e) { await out.abort().catch(()=>{}); throw e; }
    const written=performance.now();
    const read=new Uint8Array(await (await file.getFile()).arrayBuffer());
    const end=performance.now();
    if (read.length!==data.length || !read.every((v,i)=>v===data[i])) return 'El contenido leído no coincide.';
    return `1 MiB verificado · escritura ${(written-start).toFixed(1)} ms · lectura ${(end-written).toFixed(1)} ms`;
  } finally { await root.removeEntry(name); }
}

type Peripheral = {productName?:string; vendorId?:number; productId?:number};
type Ports = Navigator & {
  usb?:{requestDevice(options:{filters:never[]}):Promise<Peripheral>};
  hid?:{requestDevice(options:{filters:never[]}):Promise<Peripheral[]>};
  serial?:{requestPort():Promise<{getInfo():{usbVendorId?:number;usbProductId?:number}}>};
};
const ports=navigator as Ports;
async function choose(kind:string) {
  const device=kind==='USB' ? await ports.usb!.requestDevice({filters:[]}) :
    kind==='HID' ? (await ports.hid!.requestDevice({filters:[]}))[0] :
    await ports.serial!.requestPort().then(port=>{
      const info=port.getInfo();
      return {productName:'Puerto serie',vendorId:info.usbVendorId,productId:info.usbProductId};
    });
  if (!device) return 'Selección cancelada.';
  const hex=(v?:number)=>v?.toString(16).padStart(4,'0') ?? 'no disponible';
  return `${device.productName || kind} · VID ${hex(device.vendorId)} · PID ${hex(device.productId)}`;
}

function Probe({disk}:{disk:boolean}) {
  const [busy,setBusy]=useState(false), [message,setMessage]=useState('');
  const options=disk ? {'Verificar 1 MiB':!!navigator.storage?.getDirectory} : {USB:!!ports.usb,HID:!!ports.hid,Serie:!!ports.serial};
  async function run(key:string) {
    setBusy(true); setMessage('Esperando…');
    try { setMessage(await (disk?storageTest():choose(key))); }
    catch(e) { setMessage(reason(e)); }
    finally { setBusy(false); }
  }
  return <ToolPanel title={disk?'Archivo temporal privado':'Selección de dispositivo'} description={disk?'Crea, verifica y elimina un archivo en el espacio del sitio. Los tiempos incluyen caché y no miden la velocidad física del disco.':'Solo consulta la identificación. No abre el dispositivo. Puedes revocar el permiso desde los ajustes del sitio.'}>
    <div className="flex flex-wrap gap-2">{Object.entries(options).map(([k,ok])=><button className={button.primary} disabled={!ok||busy} key={k} onClick={()=>void run(k)}>{k}{!ok?' · No disponible':''}</button>)}</div>
    <p role="status" className="mt-3 break-all">{message || (!Object.values(options).some(Boolean) && unavailable)}</p>
  </ToolPanel>;
}

export default function DeviceTools({id}:{id:string}) {
  switch (id) {
    case 'camera-test': case 'mic-test': return <Capture camera={id==='camera-test'}/>;
    case 'speaker-test': return <Speakers/>;
    case 'input-test': return <InputTest/>;
    case 'gamepad-test': return <Gamepads/>;
    case 'screen-test': return <Display/>;
    case 'storage-test': return <div className="space-y-4"><DiskHealth/><Probe disk/></div>;
    default: return <div className="space-y-4"><Probe disk={false}/><NetworkTools id="bluetooth-check"/></div>;
  }
}
