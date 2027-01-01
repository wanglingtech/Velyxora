import React, { useEffect, useState } from 'react';
import { Bell, RefreshCw } from 'lucide-react';
import { apiClient, type ProductNotice } from '../services/apiClient';

const lastRead = 'velyxora.updates.read';
const action = 'min-h-11 rounded-xl border border-white/15 px-3 text-sm disabled:opacity-50';

export function Updates({admin = false}: {admin?:boolean}) {
  const [items,setItems] = useState<ProductNotice[]>([]);
  const [open,setOpen] = useState(admin);
  const [seen,setSeen] = useState(() => {
    try { return localStorage.getItem(lastRead); } catch { return null; }
  });
  const [busy,setBusy] = useState(false);
  const [attempt,retry] = useState(0);
  const [release,setRelease] = useState<'unknown'|'current'|'changed'>('unknown');
  const [status,setStatus] = useState<'loading'|'offline'|'ready'>('loading');
  const [error,setError] = useState('');
  const [title,setTitle] = useState('');
  const [message,setMessage] = useState('');
  useEffect(() => {
    let live = true;
    const running = document.querySelector<HTMLMetaElement>('meta[name="velyxora-build"]')?.content;
    async function checkRelease() {
      if (!running) return;
      try {
        const response = await fetch('/release.json',{cache:'no-store',signal:AbortSignal.timeout(8000)});
        if (!response.ok) throw new Error();
        const {build} = await response.json();
        if (typeof build !== 'string' || !build) throw new Error();
        if (live) setRelease(build===running?'current':'changed');
      } catch { if (live) setRelease('unknown'); }
    }
    async function refresh() {
      if (document.hidden) return;
      void checkRelease();
      try {
        const data = await apiClient.auth.updates();
        if (!Array.isArray(data)) throw new Error();
        if (live) { setItems(data); setStatus('ready'); }
      } catch { if (live) setStatus('offline'); }
    }
    void refresh();
    const timer = window.setInterval(refresh, 300000);
    document.addEventListener('visibilitychange',refresh);
    return () => { live = false; clearInterval(timer); document.removeEventListener('visibilitychange',refresh); };
  },[attempt]);
  async function save(id?:string) {
    if (busy || !admin || (id && !confirm('¿Retirar este aviso del inicio?'))) return;
    setBusy(true);
    setError('');
    try {
      if (id) await apiClient.auth.withdraw(id);
      else {
        await apiClient.auth.publish(title,message);
        setTitle(''); setMessage('');
      }
      retry(n=>n+1);
    } catch { setError('No se pudo guardar. Verifica la sesión y el texto del aviso.'); }
    finally { setBusy(false); }
  }
  const newest = items[0];
  const unread = newest && newest.id !== seen;
  const label = status === 'offline' ? (release==='current'?'Versión al día · Avisos sin conexión':'Avisos sin conexión') : status === 'loading' ? 'Consultando…'
    : unread ? newest.title : 'Sin novedades pendientes';
  return <section className="mb-5 min-w-0 rounded-2xl border border-indigo-300/15 bg-indigo-500/5 p-3 text-sm sm:p-4">
    <div className="flex items-center gap-2">
      <button type="button" className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left" aria-expanded={open}
        onClick={()=>setOpen(value=>!value)}>
        <Bell size={19} className="shrink-0 text-indigo-300"/>
        <span className="min-w-0"><strong>Novedades {unread && !admin && <span className="text-cyan-300">· Nueva</span>}</strong>
          <span className="block truncate text-xs text-slate-400">{admin ? 'Publicar y retirar avisos' : label}</span>
        </span>
      </button>
      <button type="button" className={action} aria-label="Consultar novedades" onClick={()=>{setStatus('loading');retry(n=>n+1);}}><RefreshCw size={16}/></button>
    </div>
    {release==='changed' && <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-indigo-500/15 p-3">
      <p>Hay una versión nueva. Guarda tu trabajo antes de recargar.</p>
      <button type="button" className={action} onClick={()=>location.reload()}>Actualizar ahora</button>
    </div>}
    {open && <div className="mt-3 space-y-3">
      {release==='current' && <p className="text-emerald-300">Estás usando la última versión publicada.</p>}
      {admin && <form className="grid gap-3" onSubmit={e=>{e.preventDefault();void save();}}>
        <input required maxLength={90} aria-label="Título de la novedad" placeholder="Título de la novedad" className="min-w-0 rounded-xl bg-black/30 p-3" value={title} onChange={e=>setTitle(e.target.value)}/>
        <textarea required rows={3} maxLength={800} aria-label="Mensaje público" placeholder="¿Qué cambió y cómo se usa?" className="min-w-0 rounded-xl bg-black/30 p-3" value={message} onChange={e=>setMessage(e.target.value)}/>
        <button disabled={busy || !title.trim() || !message.trim()} className={`${action} bg-indigo-600 text-white`}>Publicar en el inicio</button>
        {error && <p role="alert">{error}</p>}
      </form>}
      {status !== 'ready' && <p role="status">{status==='offline'?'No se pudo consultar el servidor.':'Consultando…'}</p>}
      {status==='ready' && !newest && <p>No hay avisos publicados.</p>}
      {items.map(item=><article key={item.id} className="border-t border-white/10 pt-3 [overflow-wrap:anywhere]">
        <p className="text-xs text-slate-400">{new Date(item.createdAt).toLocaleString('es')}</p>
        <h3 className="my-1 font-semibold">{item.title}</h3>
        <p className="whitespace-pre-wrap">{item.message}</p>
        {admin && <button disabled={busy} className={`${action} mt-2`} onClick={()=>void save(item.id)}>Retirar aviso</button>}
      </article>)}
      {!admin && unread && <button className={action} onClick={()=>{
        setSeen(newest.id); setOpen(false);
        try { localStorage.setItem(lastRead,newest.id); } catch { /* Session only */ }
      }}>Marcar como leído</button>}
    </div>}
  </section>;
}
