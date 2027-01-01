import React, { useEffect, useState } from 'react';
import { Github, RefreshCw } from 'lucide-react';
import { apiClient } from '../../services/apiClient';

function GoogleMark() {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.99.66-2.25 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"/>
    <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9Z"/>
    <path fill="#EA4335" d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.55 10.55 0 0 0 12 1a11 11 0 0 0-9.82 6.05l3.66 2.84C6.71 7.29 9.14 5.36 12 5.36Z"/>
  </svg>;
}

export function SocialAccess() {
  const [providers, setProviders] = useState<{google:boolean; github:boolean} | null>();
  const [attempt, retry] = useState(0);
  const failed = new URLSearchParams(location.search).get('oauth') === 'failed';
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    let live = true;
    setProviders(undefined);
    fetch(`${apiClient.baseUrl}/auth/providers`, {signal:controller.signal})
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (live) setProviders(data); })
      .catch(() => { if (live) setProviders(null); })
      .finally(() => clearTimeout(timer));
    return () => { live = false; clearTimeout(timer); controller.abort(); };
  }, [attempt]);
  return <div className="mt-6 grid min-w-0 gap-3">
    {failed && <p role="alert" className="text-sm text-amber-300">No se completó el acceso. Verifica tu correo o usa el método con el que creaste la cuenta.</p>}
    {(['google','github'] as const).map(key => (
      <button type="button" key={key} disabled={providers?.[key] !== true}
        onClick={() => location.assign(`${apiClient.baseUrl}/auth/oauth/${key}/start`)}
        className={`flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border px-3 py-2 text-sm font-semibold shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-400 disabled:cursor-not-allowed disabled:opacity-60 ${key === 'google' ? 'border-slate-300 bg-white text-slate-900 enabled:hover:bg-slate-100' : 'border-white/20 bg-[#24292f] text-white enabled:hover:bg-[#343b45]'}`}>
        {key === 'google' ? <GoogleMark/> : <Github size={20} aria-hidden/>}
        Continuar con {key === 'google' ? 'Google' : 'GitHub'}
      </button>
    ))}
    <div role="status" className="text-center text-xs text-slate-400">
      {providers === undefined ? 'Comprobando métodos de acceso…' : providers === null
        ? <button type="button" className="inline-flex min-h-11 items-center gap-2" onClick={() => retry(attempt+1)}><RefreshCw size={15}/> Sin conexión al servidor · Reintentar</button>
        : (!providers.google || !providers.github) && 'Los métodos atenuados aún no están disponibles.'}
    </div>
    <div className="flex items-center gap-3 text-xs text-slate-400"><hr className="flex-1 border-white/10"/>o usa tu correo<hr className="flex-1 border-white/10"/></div>
  </div>;
}
