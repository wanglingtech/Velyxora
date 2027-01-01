import React, { useEffect, useState } from 'react';
import { PUBLIC_TOOL_REGISTRY } from '../registry/tools';
import { apiClient, type BackendHealth } from '../services/apiClient';

type Tool = typeof PUBLIC_TOOL_REGISTRY[number];
const labels:Record<string,string> = {
  database:'PostgreSQL', storage:'Almacenamiento', libreOffice:'LibreOffice',
  ffmpeg:'FFmpeg', ffprobe:'FFprobe', ytDlp:'yt-dlp',
};

function readiness(tool:Tool, health:BackendHealth|null|undefined) {
  if (tool.processingMode === 'CLIENT_SIDE') return 'Local · depende del navegador';
  if (health === undefined) return 'Consultando servidor…';
  if (!health) return 'Sin respuesta del servidor';
  const required = new Set<string>(['database', ...tool.requiredServices ?? []]);
  if (tool.id !== 'url-shortener') required.add('storage');
  if (required.has('ffmpeg')) required.add('ffprobe');
  const missing = [...required].filter(k=>!health.services[k as keyof BackendHealth['services']]);
  return missing.length ? `Falta: ${missing.map(k=>labels[k] || k).join(', ')}` : 'Dependencias disponibles';
}

export function ToolHealth({tool}:{tool?:Tool}) {
  const [health,setHealth] = useState<BackendHealth|null>();
  const [query,setQuery] = useState('');
  const [attempt,retry] = useState(0);
  useEffect(()=>{
    let live = true;
    setHealth(undefined);
    void apiClient.checkHealth(attempt>0).then(data=>{if(live) setHealth(data);});
    return ()=>{live=false;};
  },[attempt]);
  const refresh = <button type="button" className="min-h-11 rounded-xl border border-white/15 px-3 text-xs" disabled={health===undefined} onClick={()=>retry(n=>n+1)}>Comprobar de nuevo</button>;
  if (tool) return <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 p-3 text-xs">
    <p role="status">{tool.processingMode==='HYBRID'?'Funciones remotas':'Procesamiento en servidor'} · {readiness(tool,health)}</p>
    {refresh}
  </div>;
  const tools = PUBLIC_TOOL_REGISTRY.filter(t=>`${t.name} ${t.id} ${readiness(t,health)}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <details className="rounded-2xl border border-white/10 p-4">
    <summary className="cursor-pointer py-3 font-semibold">Herramientas y servicios · {PUBLIC_TOOL_REGISTRY.length}</summary>
    <div className="my-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3" role="status">
      {health ? Object.entries(health.services).map(([k,ok])=><p key={k} className="rounded-xl bg-black/20 p-3 text-sm">
        {labels[k]??k} · <span className={ok?'text-emerald-300':'text-amber-300'}>{ok?'Disponible':'No disponible'}</span>
      </p>) : <p>{health===null?'Servidor sin respuesta':'Consultando…'}</p>}
    </div>
    {refresh}
    <p className="my-3 text-xs text-slate-400">Se comprueban dependencias. Abre cada herramienta para probar una operación con tus archivos.</p>
    <input className="mb-2 w-full rounded-xl bg-black/30 p-3" type="search" aria-label="Filtrar herramientas" placeholder="Buscar nombre, local o dependencia" value={query} onChange={e=>setQuery(e.target.value)}/>
    <div className="max-h-[55dvh] overflow-y-auto">
      {tools.map(t=><a key={t.id} href={`/tools/${t.id}`} target="_blank" rel="noopener noreferrer" className="flex flex-wrap justify-between gap-2 border-t border-white/10 py-3 text-sm hover:text-indigo-300">
        {t.name}<span className="text-xs text-slate-400">{readiness(t,health)}</span>
      </a>)}
      {!tools.length && <p>Sin coincidencias</p>}
    </div>
  </details>;
}
