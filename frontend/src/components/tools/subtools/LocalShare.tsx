import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import decode from 'jsqr';
import { LocalTransfer, readManifest, type TransferUpdate } from '../../../services/localTransfer';
import { downloadService } from '../../../services/downloadService';
import { formatFileSize } from '../../../services/detectionService';
import { ToolPanel } from '../workspace/ToolWorkspace';
import { workspaceButton as button } from '../workspace/workspaceStyles';
import { copyText as writeClipboard } from '../../../services/clipboard';

const field = 'w-full min-w-0 rounded-xl border border-white/10 bg-black/25 p-3 font-mono text-xs text-white';

function Scanner({onCode}:{onCode:(text:string)=>void}) {
  const video = useRef<HTMLVideoElement>(null);
  const [error,setError] = useState('');
  useEffect(()=>{
    let active = true;
    let camera:MediaStream|undefined;
    let timer:number|undefined;
    const stop = () => {
      active=false;
      window.clearTimeout(timer);
      camera?.getTracks().forEach(track=>track.stop());
    };
    async function scan() {
      const element = video.current!;
      camera = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280}}});
      if (!active) { stop(); return; }
      element.srcObject=camera;
      await element.play();
      const canvas=document.createElement('canvas');
      const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
      function tick() {
        if (!active) return;
        const side = Math.min(element.videoWidth,element.videoHeight);
        if (side) {
          canvas.width=canvas.height=Math.min(side,960);
          ctx.drawImage(element,(element.videoWidth-side)/2,(element.videoHeight-side)/2,side,side,0,0,canvas.width,canvas.height);
          const image = ctx.getImageData(0,0,canvas.width,canvas.height);
          const qr=decode(image.data,image.width,image.height,{inversionAttempts:'dontInvert'});
          if (qr && /^VX[1G]\./.test(qr.data)) { stop(); onCode(qr.data); return; }
        }
        timer=window.setTimeout(tick,250);
      }
      tick();
    }
    void scan().catch(()=>{
      if (active) setError('Cámara no disponible. Pega el código manualmente.');
      stop();
    });
    return stop;
  },[onCode]);
  return error ? <p role="alert">{error}</p> : <video className="mx-auto aspect-square w-full max-w-xs rounded-xl object-cover" ref={video} muted playsInline/>;
}

function CodeOutput({code}:{code:string}) {
  const [qr,setQr] = useState('');
  const [feedback,setFeedback] = useState('');
  useEffect(()=>{
    let active=true;
    QRCode.toDataURL(code,{width:700,margin:4,errorCorrectionLevel:'L'})
      .then(url=>{ if(active) setQr(url); }).catch(()=>{ if(active) setFeedback('Usa el código de texto.'); });
    return ()=>{ active=false; };
  },[code]);
  return <div className="min-w-0 space-y-3">
    {qr && <img className="mx-auto w-full max-w-sm rounded-lg" src={qr} alt="QR de vinculación"/>}
    <textarea className={field} rows={3} readOnly value={code} aria-label="Código para compartir" onFocus={e=>e.target.select()}/>
    <button className={button.secondary} onClick={async()=>{
      try {if (!await writeClipboard(code)) throw new Error('copy-failed'); setFeedback('Copiado');}
      catch {setFeedback('Selecciona y copia el texto manualmente.');}
    }}>Copiar código</button> <span role="status">{feedback}</span>
  </div>;
}

function CodeInput({submit,disabled,label}:{submit:(code:string)=>void;disabled:boolean;label:string}) {
  const [code,setCode] = useState('');
  const [scan,setScan] = useState(false);
  const scanned = React.useCallback((text:string)=>{ setCode(text); setScan(false); },[]);
  return <fieldset disabled={disabled} className="min-w-0 space-y-3">
    <textarea aria-label="Código recibido" className={field} rows={4} maxLength={32768} placeholder="Pega el código del otro dispositivo" value={code} onChange={e=>setCode(e.target.value)}/>
    {scan && <Scanner onCode={scanned}/>}
    <div className="flex flex-wrap gap-2">
      <button className={button.secondary} onClick={()=>setScan(!scan)}>{scan ? 'Apagar cámara' : 'Escanear QR'}</button>
      <button className={`${button.primary} disabled:opacity-40`} disabled={!code.trim()} onClick={()=>{setScan(false);submit(code);}}>{label}</button>
    </div>
  </fieldset>;
}

const labels = {
  pairing:'Vinculando…',ready:'Canal cifrado conectado',pending:'Esperando aceptación…',
  incoming:'Solicitud de envío',sending:'Enviando…',receiving:'Recibiendo…',sent:'Recepción confirmada',
  received:'Archivos recibidos',declined:'Envío rechazado',
};

function Exchange({session,value,sender}:{session?:LocalTransfer;value:TransferUpdate;sender:boolean}) {
  const [verified,setVerified] = useState(false);
  const [files,setFiles] = useState<File[]>([]);
  const [error,setError] = useState('');
  const {state,pin,bytes,received} = value;
  const canSend = sender && (state==='ready' || state==='declined');
  const list:TransferUpdate['files'] = canSend ? files : value.files;
  const size = list.reduce((sum,f)=>sum+f.size,0);
  return <div className="space-y-4">
    <p className="font-semibold text-emerald-200" role="status">{labels[state]}</p>
    {state!=='received' && state!=='sent' && <div className="space-y-2 rounded-xl bg-indigo-500/10 p-4">
      <p>Compara esta huella en ambas pantallas. Si no coincide, cierra la sesión.</p>
      <strong className="block font-mono text-xl tracking-widest">{pin}</strong>
      <label className="flex min-h-10 items-center gap-2"><input type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/> Las huellas coinciden</label>
    </div>}
    {canSend && <label className="block">Selecciona hasta 20 archivos · 256 MB en total
      <input className={`${field} mt-2`} type="file" multiple onChange={e=>{
        const next = Array.from(e.target.files ?? []);
        setFiles([]); setError('');
        try { if (next.length) readManifest(next); setFiles(next); }
        catch { setError('Selecciona hasta 20 archivos que sumen como máximo 256 MB.'); }
      }}/>
    </label>}
    {!sender && state==='ready' && <p>Espera a que el emisor seleccione sus archivos.</p>}
    {list.length>0 && <>
      <ul className="divide-y divide-white/10">{list.map((item,index)=>
        <li key={index} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span className="min-w-0 break-all">{item.name} · {formatFileSize(item.size)}</span>
          {state==='received' && <button className={button.primary} onClick={()=>downloadService.downloadBlob(received[index],item.name,true)}>Guardar</button>}
        </li>)}</ul>
      <p>{list.length} archivos · {formatFileSize(size)}</p>
    </>}
    {error && <p role="alert">{error}</p>}
    {canSend && <button disabled={!verified || !files.length} className={`${button.primary} disabled:opacity-40`} onClick={()=>session?.offer(files)}>Solicitar envío</button>}
    {state==='incoming' && <div className="flex flex-wrap gap-2">
      <button className={`${button.primary} disabled:opacity-40`} disabled={!verified} onClick={()=>session?.respond(true)}>Aceptar archivos</button>
      <button className={button.secondary} onClick={()=>session?.respond(false)}>Rechazar</button>
    </div>}
    {(state==='sending' || state==='receiving') && <>
      <progress className="w-full" aria-label="Transferencia" max={size || 1} value={bytes}/>
      <p>{formatFileSize(bytes)} de {formatFileSize(size)}</p>
    </>}
    {state==='received' && <p>Guarda los archivos antes de salir o reiniciar.</p>}
  </div>;
}

export default function LocalShare() {
  const peer = useRef<LocalTransfer|null>(null);
  const [role,setRole] = useState<'send'|'receive'>();
  const [code,setCode] = useState('');
  const [busy,setBusy] = useState(false);
  const [waiting,setWaiting] = useState(false);
  const [value,setValue] = useState<TransferUpdate>();
  const [error,setError] = useState('');
  useEffect(()=>()=>{peer.current?.close();peer.current=null;},[]);
  function reset() {
    peer.current?.close(); peer.current=null;
    setCode('');setError('');setBusy(false);setWaiting(false);setValue(undefined);setRole(undefined);
  }
  async function pair(action:'create'|'answer'|'finish',text='') {
    let session:LocalTransfer;
    try {
      session = peer.current ?? new LocalTransfer(setValue,message=>{
      if (peer.current!==session) return;
      setError(message); setBusy(false); setWaiting(false);
      setValue(old=>old?.state==='received' || old?.state==='sent' ? old : undefined);
      peer.current=null;
      });
    } catch {
      setError('El navegador bloqueó WebRTC. Comprueba los permisos de red local y reinicia la sesión.');
      return;
    }
    peer.current=session;
    setBusy(true);setError('');
    try {
      if (action==='finish') {
        await session.finish(text);
        if (peer.current===session) setWaiting(true);
      } else {
        const output = action==='create' ? await session.create() : await session.answer(text);
        if (peer.current===session) setCode(output);
      }
    } catch (cause) {
      if (peer.current===session) {
        session.close();peer.current=null;
        setBusy(false);
        setError(cause instanceof Error && /^(No hay una ruta|Este navegador|Código o datos)/.test(cause.message)
          ? cause.message : 'No se pudo vincular. Comprueba la red local, los permisos y el orden de los códigos. Reinicia e inténtalo otra vez.');
      }
    } finally { if (peer.current===session) setBusy(false); }
  }
  if (!window.isSecureContext || !window.RTCPeerConnection)
    return <ToolPanel title="Envío local">Necesitas HTTPS y un navegador con WebRTC.</ToolPanel>;
  return <ToolPanel title="Enlace directo · WebRTC" description="Abre esta herramienta en ambos equipos de la misma red. Sin cuenta, servidor de señalización ni retransmisión de archivos. Mantén ambas pestañas abiertas."
    actions={role && <button className={button.secondary} onClick={reset}>{error || value?.state==='received' || value?.state==='sent' ? 'Reiniciar' : 'Cancelar sesión'}</button>}
    bodyClassName="space-y-4 text-sm leading-relaxed text-slate-300">
    {!role && <>
      <div className="grid gap-3 sm:grid-cols-2">
        <button className={button.primary} onClick={()=>{setRole('send');void pair('create');}}>Enviar archivos</button>
        <button className={button.secondary} onClick={()=>setRole('receive')}>Recibir archivos</button>
      </div>
      <p>Primero pasa el código del emisor al receptor y luego la respuesta de vuelta. Usa el QR o copia el texto. Los códigos contienen datos de conexión: compártelos solo con el otro equipo.</p>
      <p>Hasta 20 archivos y 256 MB por sesión. La transferencia usa la red local y funciona sin Internet una vez cargada la herramienta. Las redes de invitados y el aislamiento Wi-Fi pueden impedir la conexión.</p>
      <p>No es interoperable con LocalSend: ambos equipos deben abrir esta página y mantenerla abierta durante el envío.</p>
    </>}
    {busy && <p role="status">Preparando enlace…</p>}
    {error && <p role="alert" className="text-amber-200">{error}</p>}
    {value ? <Exchange session={peer.current ?? undefined} value={value} sender={role==='send'}/> :
      !error && (waiting ? <p role="status">Conectando ambos equipos…</p> :
        role==='send' && code ? <div className="grid gap-5 md:grid-cols-2">
          <div className="min-w-0 space-y-3"><h4>1. Muestra este código al receptor</h4><CodeOutput code={code}/></div>
          <div className="min-w-0 space-y-3"><h4>2. Introduce la respuesta del receptor</h4>
            <CodeInput label="Conectar" submit={text=>void pair('finish',text)} disabled={busy}/></div>
        </div> : role==='receive' && <div className="mx-auto max-w-lg space-y-3">
          {code ? <><h4>2. Devuelve este código al emisor antes de 90 segundos</h4><CodeOutput code={code}/></> :
            <><h4>1. Introduce el código del emisor</h4><CodeInput label="Crear respuesta" submit={text=>void pair('answer',text)} disabled={busy}/></>}
        </div>)}
  </ToolPanel>;
}
