import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useEscapeToClose, useFocusTrap, useScrollLock } from '../../../hooks/useModalBehavior';
import { asset, defaults, exportIcon, renderIcon, searchIcons, snippets,
  type Collection, type Glyph, type IconStyle } from '../../../services/iconLibrary';
import { ToolPanel } from '../workspace/ToolWorkspace';
import { workspaceButton as button } from '../workspace/workspaceStyles';
import { toast } from '../../common/toast';
import { copyText as writeClipboard } from '../../../services/clipboard';

const field = 'min-h-11 w-full min-w-0 rounded-xl border border-white/10 bg-[#08090d] px-3 text-sm text-white';
const source = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
type Selection = { set: Collection; name: string; glyph: Glyph };

function Detail({ icon, close }: { icon: Selection; close: () => void }) {
  const dialog = useRef<HTMLDivElement>(null);
  useScrollLock(true);
  useFocusTrap(dialog, true);
  useEscapeToClose(true, close);
  const [style, setStyle] = useState(defaults);
  const change = (patch: Partial<IconStyle>) => setStyle(current => ({ ...current, ...patch }));
  const { set, name, glyph } = icon;
  const id = `${set.prefix}-${name}`;
  const svg = renderIcon(glyph, style);
  const code = { ...snippets(id, style.size), SVG: svg };
  const [tab, setTab] = useState<keyof typeof code>('CSS');
  async function download(format: 'svg' | 'png' | 'webp') {
    try {
      const file = await exportIcon(svg, style.size, format);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = `${id}.${format}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1500);
    } catch {
      toast.error('No se pudo exportar en ese formato. Prueba con SVG.');
    }
  }
  async function copy(text: string) {
    try {
      if (!await writeClipboard(text)) throw new Error('copy-failed');
      toast.success('Copiado');
    } catch { toast.error('No se pudo acceder al portapapeles'); }
  }
  return <div className="fixed inset-0 z-[80] grid place-items-center bg-black/75 p-3 backdrop-blur-sm"
    onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
    <div role="dialog" ref={dialog} aria-modal="true" aria-labelledby="icon-title"
      className="max-h-[94dvh] w-full min-w-0 max-w-3xl space-y-4 overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-[#101218] p-4 text-xs text-slate-300 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 break-words"><p>{set.name}</p><h3 id="icon-title" className="text-lg font-semibold text-white">{name}</h3></div>
        <button className={button.secondary} onClick={close}>Cerrar</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid min-h-32 place-items-center rounded-xl border border-white/10 bg-slate-950 p-4"
          style={{ backgroundImage: 'radial-gradient(#334155 1px, transparent 1px)', backgroundSize: '14px 14px' }}>
          <img className="h-28 w-28 sm:h-44 sm:w-44" src={source(svg)} alt={name}/>
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-3">
          <label>Tamaño<select className={field} value={style.size} onChange={e => change({size:+e.target.value})}>
            {[16,24,32,48,64,96,128,256,512,1024,2048].map(n => <option key={n} value={n}>{n} px</option>)}
          </select></label>
          <label>Forma<select className={field} value={style.shape} onChange={e => change({shape:e.target.value as IconStyle['shape']})}>
            <option value="none">Sin fondo</option><option value="square">Cuadrado</option>
            <option value="round">Redondeado</option><option value="circle">Círculo</option>
          </select></label>
          <label>Color<input type="color" className={field} value={style.color} onChange={e => change({color:e.target.value})}/></label>
          <label>Fondo<input type="color" className={field} value={style.background}
            onChange={e => change({background:e.target.value, shape:style.shape === 'none' ? 'round' : style.shape})}/></label>
          <button className={button.secondary} onClick={() => change({rotation:(style.rotation+90)%360})}>Girar {style.rotation}°</button>
          <button className={style.flip ? button.primary : button.secondary} aria-pressed={style.flip} onClick={() => change({flip:!style.flip})}>Reflejar</button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {(['svg','png','webp'] as const).map(format =>
          <button className={button.primary} key={format} aria-label={`Descargar ${format.toUpperCase()}`} onClick={() => void download(format)}>{format.toUpperCase()}</button>)}
        <button className={button.ghost} onClick={() => setStyle(defaults)}>Restablecer</button>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
        <code className="break-all text-indigo-300">vx-{id}</code>
        <button className={button.ghost} onClick={() => void copy(`vx-${id}`)}>Copiar clase</button>
      </div>
      <p>Guarda {id}.svg junto a tu CSS y usa la clase en HTML, React o Vue. También puedes insertar el SVG directamente.</p>
      <div className="flex flex-wrap gap-1">
        {(Object.keys(code) as (keyof typeof code)[]).map(key =>
          <button key={key} className={key === tab ? button.primary : button.ghost} aria-pressed={tab === key} onClick={() => setTab(key)}>{key}</button>)}
      </div>
      <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap break-all rounded-xl bg-black/40 p-3 text-indigo-100">{code[tab]}</pre>
      <button className={button.secondary} onClick={() => void copy(code[tab])}>Copiar {tab}</button>
      <p className="break-words">Fuente: <a className="underline" href={set.author.url} target="_blank" rel="noreferrer">{set.author.name}</a> vía Iconify · Licencia: <a className="underline" href={set.license.url} target="_blank" rel="noreferrer">{set.license.title}</a></p>
    </div>
  </div>;
}

const pageSize = 48;
export function IconLibrary() {
  const [sets, setSets] = useState<Collection[]>([]);
  const [category, setCategory] = useState('');
  const [prefix, setPrefix] = useState('');
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [selected, select] = useState<Selection | null>(null);
  const [retry, refresh] = useState(0);
  const [error, fail] = useState(false);
  const [icons, setIcons] = useState<Selection[]>([]);
  useEffect(() => {
    let active = true;
    asset<Collection[]>('catalog').then(data => { if (active) setSets(data); })
      .catch(() => { if (active) fail(true); });
    return () => { active = false; };
  }, [retry]);
  useEffect(() => {
    const timer = setTimeout(() => { setQuery(input.trim()); setPage(0); }, 220);
    return () => clearTimeout(timer);
  }, [input]);
  const available = useMemo(() => sets.filter(s => !category || s.category === category), [sets,category]);
  const results = useMemo(() => searchIcons(available.filter(s => !prefix || prefix === s.prefix), query), [available,prefix,query]);
  const total = results.reduce((sum, r) => sum + r.matches.length, 0);
  useEffect(() => {
    let active = true;
    setIcons([]);
    fail(false);
    let skip = page * pageSize;
    const pending: Promise<Selection>[] = [];
    for (const {set, matches} of results) {
      if (skip >= matches.length) { skip -= matches.length; continue; }
      for (const idx of matches.slice(skip, skip + pageSize - pending.length)) {
        pending.push(asset<Glyph[]>(`${set.prefix}/${Math.floor(idx / 128)}`).then(data =>
          ({set, name:set.names[idx], glyph:data[idx % 128]})));
      }
      skip = 0;
      if (pending.length === pageSize) break;
    }
    Promise.all(pending).then(items => { if (active) setIcons(items); })
      .catch(() => { if (active) fail(true); });
    return () => { active = false; };
  }, [results,page,retry]);
  const pagination = <div className="flex flex-wrap items-center justify-between gap-2">
    <button disabled={!page} className={`${button.secondary} disabled:opacity-40`} onClick={() => setPage(page-1)}>Anterior</button>
    <span className="text-xs text-slate-400">{page+1} / {Math.ceil(total/pageSize)}</span>
    <button disabled={(page+1)*pageSize >= total} className={`${button.secondary} disabled:opacity-40`} onClick={() => setPage(page+1)}>Siguiente</button>
  </div>;
  return <ToolPanel title="Catálogo Iconify" description={`${sets.length} colecciones · Elige un icono para editarlo y obtener su código.`} bodyClassName="space-y-4">
    <div className="grid gap-2 md:grid-cols-3">
      <input className={field} type="search" aria-label="Buscar iconos" placeholder="Nombre en inglés: home, star…" value={input} onChange={e => setInput(e.target.value)}/>
      <select aria-label="Categoría" className={field} value={category} onChange={e => { setCategory(e.target.value); setPrefix(''); setPage(0); }}>
        <option value="">Todas las categorías</option>
        {[...new Set(sets.map(s => s.category))].sort().map(c => <option key={c}>{c}</option>)}
      </select>
      <select aria-label="Colección" className={field} value={prefix} onChange={e => { setPrefix(e.target.value); setPage(0); }}>
        <option value="">Todas las colecciones</option>
        {available.map(s => <option key={s.prefix} value={s.prefix}>{s.name} ({s.names.length})</option>)}
      </select>
    </div>
    <div className="flex flex-wrap gap-1">
      {available.slice(0,6).map(s => <button key={s.prefix} className={s.prefix === prefix ? button.primary : button.ghost}
        onClick={() => { setPrefix(prefix === s.prefix ? '' : s.prefix); setPage(0); }}>{s.name}</button>)}
    </div>
    <p role="status" className="text-xs text-slate-400">{error ? 'No se pudo cargar el catálogo. Sin conexión solo están disponibles los bloques en caché.' :
      !sets.length || (total && !icons.length) ? 'Cargando iconos…' : total ? `${total.toLocaleString('es')} resultados en ${results.length} colecciones` : 'Sin resultados. Prueba otro nombre o colección.'}</p>
    {error && <button className={button.secondary} onClick={() => refresh(retry+1)}>Reintentar</button>}
    {total > pageSize && pagination}
    <div className="grid gap-2" style={{gridTemplateColumns:'repeat(auto-fill,minmax(108px,1fr))'}}>
      {icons.map(icon => <button key={`${icon.set.prefix}:${icon.name}`} title={`${icon.set.name} · ${icon.name}`} onClick={() => select(icon)}
        className="min-w-0 rounded-xl border border-white/10 bg-[#090b12] p-3 text-center hover:border-indigo-400 focus-visible:outline-indigo-400">
        <img alt="" width={32} height={32} className="mx-auto mb-3" src={source(renderIcon(icon.glyph,{...defaults,color:'#e0e7ff'}))}/>
        <span className="block truncate text-xs text-white">{icon.name}</span>
        <span className="block truncate text-[11px] text-slate-400">{icon.set.name}</span>
      </button>)}
    </div>
    {total > pageSize && pagination}
    {selected && <Detail icon={selected} close={() => select(null)}/>}
  </ToolPanel>;
}
