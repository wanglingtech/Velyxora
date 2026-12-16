import {useEffect,useRef,useState} from 'react';
import {fetchVideo} from '../../services/publicVideo';
import {downloadService} from '../../services/downloadService';
import {workspaceButton as btn} from './workspace/workspaceStyles';

export function PublicVideo({url}:{url:string}){
  const [links,list]=useState<string[]>([]);
  const [message,say]=useState('');
  const [busy,setBusy]=useState(false);
  const task=useRef<AbortController|null>(null);
  useEffect(()=>()=>task.current?.abort(),[]);
  async function start(target:string){
    if(task.current)return;
    const c=new AbortController();
    task.current=c;setBusy(true);say('Comprobando el enlace…');
    const timer=setTimeout(()=>c.abort(),180000);
    try{
      const result=await fetchVideo(target,c.signal,n=>say(`${(n/1048576).toFixed(1)} MB recibidos`));
      if(c.signal.aborted)return;
      if(result.links){list(result.links);say('Selecciona una fuente pública para comprobarla y descargarla.');}
      else{
        downloadService.downloadBlob(result.blob,`video.${result.ext}`);
        say('Archivo verificado. Descarga iniciada.');
      }
    }catch(e){
      if(c.signal.aborted)say('Descarga cancelada o tiempo agotado.');
      else say(e instanceof TypeError?'Enlace incorrecto, redirección o acceso bloqueado por el sitio (CORS). Prueba Analizar con el servidor.':String(e instanceof Error?e.message:e));
    }finally{clearTimeout(timer);task.current=null;setBusy(false);}
  }
  return <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-sm">
    <div className="flex flex-wrap items-center gap-3">
      <button className={btn.secondary} disabled={!url.trim()||busy} onClick={()=>start(url.trim())}>Buscar o descargar vídeo en el navegador</button>
      {busy&&<button className={btn.ghost} onClick={()=>task.current?.abort()}>Cancelar</button>}
      <span className="text-xs text-slate-400">HTTPS · archivo directo o página pública con acceso permitido · hasta 256 MB</span>
    </div>
    <p role="status" className="break-words text-indigo-200">{message}</p>
    {links.map((link,i)=><button className={`${btn.ghost} max-w-full truncate`} key={link} disabled={busy} onClick={()=>start(link)}>
      Fuente {i+1} · {new URL(link).hostname} · {new URL(link).pathname.split('/').pop()?.slice(0,40)}
    </button>)}
  </div>;
}
