import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { basicSetup } from 'codemirror';
import { EditorView, keymap } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import { copyText } from '../../../services/clipboard';
import { downloadService } from '../../../services/downloadService';
import { bytes, cacheName, draftKey, draftLimit, examples, getPackage, packages, parseSource, projectZip, standalone, type Language, type Source } from '../../../services/webStudio';
import { workspaceButton as button } from '../workspace/workspaceStyles';

const modes={html:html(),css:css(),js:javascript()};
const tabs=Object.keys(modes) as Language[];
const errorText=(e:unknown)=>e instanceof Error?e.message:'Operación no disponible.';
type Run = {source:Source; libraries:string[]; id:number};
type Line = {level:string; text:string};

function Editor({lang,value,onEdit}:{lang:Language;value:string;onEdit:(lang:Language,v:string)=>void}) {
  const host=useRef<HTMLDivElement>(null);
  const initial=useRef(value);
  const current=useRef<EditorView|null>(null);
  useEffect(()=>{
    const view=new EditorView({
      parent:host.current!,doc:initial.current,
      extensions:[basicSetup,oneDark,modes[lang],keymap.of([indentWithTab]),EditorView.lineWrapping,
        EditorView.contentAttributes.of({'aria-label':`Código ${lang.toUpperCase()}`}),
        EditorView.theme({'&':{height:'100%',fontSize:'14px'},'.cm-scroller':{overflow:'auto'},'.cm-content':{paddingBlock:'12px'}}),
        EditorView.updateListener.of(change=>{if (change.docChanged) onEdit(lang,change.state.doc.toString());})],
    });
    current.current=view;
    return ()=>{current.current=null;view.destroy();};
  },[lang,onEdit]);
  useEffect(()=>{
    const view=current.current;
    if (view && view.state.doc.toString()!==value) view.dispatch({changes:{from:0,to:view.state.doc.length,insert:value}});
  },[value]);
  return <div ref={host} className="h-full min-w-0 overflow-hidden"/>;
}

function Preview({run,append,storage}:{run:Run;append:(line:Line)=>void;storage:React.RefObject<string>}) {
  const frame=useRef<HTMLIFrameElement>(null);
  useEffect(()=>{
    const nonce=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    let port:MessagePort|undefined;
    function connect(event:MessageEvent) {
      if (event.source!==frame.current?.contentWindow || event.origin!=='null' ||
          event.data?.studio!==nonce || !event.ports[0]) return;
      window.removeEventListener('message',connect);
      port=event.ports[0];
      port.onmessage=({data})=>{
        if (typeof data?.storage==='string' && data.storage.length<=524288) storage.current=data.storage;
        if (typeof data?.text==='string' && typeof data.level==='string') append({text:data.text.slice(0,2000),level:data.level.slice(0,8)});
      };
      port.postMessage({...run.source,libraries:run.libraries,storage:storage.current});
    }
    window.addEventListener('message',connect);
    frame.current!.src=`/studio/frame.html#${nonce}`;
    return ()=>{window.removeEventListener('message',connect);port?.close();};
  },[run,append,storage]);
  return <iframe className="h-full w-full bg-white" title="Resultado del prototipo" sandbox="allow-scripts"
    ref={frame} referrerPolicy="no-referrer"/>;
}

function readDraft() {
  try { return parseSource(localStorage.getItem(draftKey) || 'null'); }
  catch { return examples; }
}
const snippets={
  tarjeta:'.tarjeta { padding: 1.5rem; border-radius: 1rem; background: #26324a; color: white; }',
  centro:'.centro { display: grid; place-items: center; }',
  mosaico:'.mosaico { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%, 14rem),1fr)); gap: 1rem; }',
};

export default function WebStudio({standaloneTab=false}:{standaloneTab?:boolean}) {
  const [source,setSource]=useState<Source>(readDraft);
  const [tab,setTab]=useState<Language>('html');
  const [result,setResult]=useState(false);
  const [width,setWidth]=useState(standaloneTab?34:45);
  const [layout,setLayout]=useState<'split'|'code'|'view'>('split');
  const [consoleOpen,setConsoleOpen]=useState(!standaloneTab);
  const storage=useRef('[]');
  const viewport=useRef<HTMLDivElement>(null);
  const [auto,setAuto]=useState(source===examples);
  const [run,setRun]=useState<Run|null>(null);
  const sequence=useRef(0);
  const [lines,setLines]=useState<Line[]>([]);
  const [saved,setSaved]=useState('');
  const [message,setMessage]=useState('');
  const [libs,setLibs]=useState<Record<string,string>>({});
  const [copiedTab,setCopiedTab]=useState<Language|null>(null);
  const [busy,setBusy]=useState(false);
  const [usage,setUsage]=useState<StorageEstimate>({});
  const [expanded,setExpanded]=useState(standaloneTab);
  const changedElsewhere=useRef(false);
  useEffect(()=>{
    function conflict(event:StorageEvent) {
      if (event.key!==draftKey) return;
      changedElsewhere.current=true;
      setSaved('Otra pestaña cambió el borrador. Recarga para abrirlo o guarda manualmente para sustituirlo.');
    }
    window.addEventListener('storage',conflict);
    return ()=>window.removeEventListener('storage',conflict);
  },[]);
  const edit=useCallback((lang:Language,v:string)=>setSource(old=>old[lang]===v?old:{...old,[lang]:v}),[]);
  const append=useCallback((line:Line)=>setLines(old=>[...old.slice(-99),line]),[]);
  const size=bytes(JSON.stringify(source));
  const pressure=usage.quota ? (usage.usage??0)/usage.quota : 0;
  const save=useCallback((manual=false)=>{
    if (changedElsewhere.current && (!manual || !confirm('¿Sustituir los cambios de la otra pestaña?'))) return false;
    try {
      if (size>draftLimit) throw Error();
      localStorage.setItem(draftKey,JSON.stringify(source));
      changedElsewhere.current=false;
      setSaved('Borrador guardado en este navegador');
      return true;
    } catch { setSaved('No se guardó. Exporta el proyecto antes de salir.'); return false; }
  },[size,source]);
  const execute=useCallback(()=>{
    if (size>draftLimit) { setMessage('Reduce el proyecto a 1 MiB para ejecutar.'); return; }
    setLines([]);
    setRun({id:++sequence.current,source,libraries:Object.values(libs)});
  },[libs,size,source]);
  useEffect(()=>{
    const persist=()=>{save();};
    const timer=setTimeout(persist,350);
    window.addEventListener('pagehide',persist);
    return ()=>{clearTimeout(timer);window.removeEventListener('pagehide',persist);};
  },[save]);
  useEffect(()=>{
    if (!auto) return;
    const timer=setTimeout(execute,650);
    return ()=>clearTimeout(timer);
  },[execute,auto]);
  useEffect(()=>{
    function shortcut(e:KeyboardEvent) {
      if (e.key==='Escape') { setLayout('split'); if (!standaloneTab) setExpanded(false); }
      if (!e.ctrlKey && !e.metaKey) return;
      if (e.key==='Enter') {e.preventDefault();execute();setResult(true);if(layout==='code')setLayout('split');}
      if (e.key.toLowerCase()==='s') {e.preventDefault();save(true);}
    }
    window.addEventListener('keydown',shortcut,true);
    return ()=>window.removeEventListener('keydown',shortcut,true);
  },[execute,save,standaloneTab,layout]);
  useEffect(()=>{
    void navigator.storage?.estimate?.().then(setUsage).catch(()=>{});
  },[libs]);
  async function toggle(file:string) {
    setBusy(true);
    try {
      if (libs[file]) {
        const next={...libs}; delete next[file]; setLibs(next);
      } else {
        const cached=await getPackage(file,false);
        if (!cached && pressure>=.95) throw Error('Cuota casi agotada. Limpia la caché antes de descargar.');
        const data=cached || await getPackage(file,true);
        setLibs({...libs,[file]:data});
        setMessage(cached?'Activada desde la caché.':'Biblioteca descargada y activada.');
      }
    } catch(e) {setMessage(errorText(e));}
    finally {setBusy(false);}
  }
  async function importFile(file:File) {
    try {
      if (file.size>draftLimit) throw Error('Archivo mayor de 1 MiB.');
      const text=await file.text();
      const ext=file.name.split('.').pop()?.toLowerCase();
      const lang=tabs.find(t=>t===ext);
      const data=lang?{...source,[lang]:text}:parseSource(text);
      if (bytes(JSON.stringify(data))>draftLimit) throw Error('Proyecto mayor de 1 MiB.');
      if (!confirm('¿Reemplazar el contenido seleccionado? El borrador se actualizará.')) return;
      storage.current='[]';
      setAuto(false);setRun(null);setLayout('split');setResult(false);setLines([]);setTab(lang??'html');setSource(data);
      setMessage('Importado en pausa. Revisa el código antes de ejecutarlo.');
    } catch(e) {setMessage(errorText(e));}
  }
  async function download(format:'html'|'zip'|'json') {
    try {
      const libraries=Object.values(libs);
      const blob=format==='zip'?await projectZip(source,libraries):format==='html'
        ?new Blob([standalone(source,libraries)],{type:'text/html'})
        :new Blob([JSON.stringify(source)],{type:'application/json'});
      downloadService.downloadBlob(blob,`proyecto.${format}`);
    } catch(e) {setMessage(errorText(e));}
  }
  async function copyCurrent() {
    const ok=await copyText(source[tab]);
    if (!ok) { setMessage('No se pudo copiar automáticamente. Selecciona el código y cópialo manualmente.'); return; }
    setCopiedTab(tab);
    setMessage(`Código ${tab.toUpperCase()} copiado (${source[tab].length} caracteres).`);
    window.setTimeout(()=>setCopiedTab(null),2000);
  }
  const height=expanded?'max(360px,calc(100dvh - 136px))':'max(380px,66vh)';
  const onlyView=layout==='view';
  const showConsole=consoleOpen && !onlyView;
  function openTab() {
    try {
      if (!save(true)) return;
      window.open('/tools/web-studio?workspace=full','_blank','noopener,noreferrer');
    } catch {setMessage('No se pudo guardar para abrir la pestaña. Exporta el proyecto o libera espacio.');}
  }
  return <section className={`min-w-0 space-y-2 text-sm text-slate-200 ${expanded?'fixed inset-0 z-[100] overflow-y-auto bg-[#090e19] p-2':''}`}>
    <div className="flex flex-wrap items-center gap-2">
      <button className={button.primary} onClick={()=>{execute();setResult(true);if(layout==='code')setLayout('split');}}>▶ Ejecutar</button>
      <button className={button.secondary} onClick={()=>{setAuto(false);setRun(null);}}>Detener</button>
      <label className="flex min-h-10 items-center gap-2"><input type="checkbox" checked={auto} onChange={e=>setAuto(e.target.checked)}/>Automático</label>
      <button className={button.ghost} onClick={()=>save(true)}>Guardar</button>
      {!standaloneTab && <button className={button.secondary} onClick={openTab}>Abrir en pestaña completa ↗</button>}
      {!standaloneTab && <button className={button.ghost} onClick={()=>setExpanded(!expanded)}>{expanded?'Salir del modo amplio':'Ampliar'}</button>}
      {standaloneTab && <a className={button.ghost} href="/tools/web-studio">Volver a VELYXORA</a>}
      <select className="rounded-lg bg-slate-800 p-2" aria-label="Distribución" value={layout} onChange={e=>setLayout(e.target.value as typeof layout)}>
        <option value="split">Editor + vista</option><option value="code">Solo editor</option><option value="view">Solo vista previa</option>
      </select>
      {layout==='split' && <label className="ml-auto hidden items-center gap-2 text-xs lg:flex">División
        <input type="range" min={28} max={72} value={width} onChange={e=>setWidth(+e.target.value)}/>
      </label>}
    </div>
    {layout==='split' && <div className="flex flex-wrap gap-1 lg:hidden">
      <button className={result?button.ghost:button.secondary} onClick={()=>setResult(false)}>Código</button>
      <button className={!result?button.ghost:button.secondary} onClick={()=>setResult(true)}>Resultado y consola</button>
    </div>}
    <div style={{'--split':`${width}%` } as React.CSSProperties} className={`grid min-w-0 grid-cols-1 gap-2 ${layout==='split'?'lg:grid-cols-[var(--split)_minmax(0,1fr)]':''}`}>
      <div className={`min-w-0 overflow-hidden rounded-xl border border-white/10 bg-slate-950 ${onlyView?'hidden':layout==='split'&&result?'hidden lg:block':''}`}>
        <div className="flex flex-wrap items-center gap-1 p-1">{tabs.map(t=><button key={t} className={`${button.ghost} ${tab===t?'bg-indigo-500/25 text-white':''}`} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t.toUpperCase()}</button>)}<button type="button" className={`${button.ghost} ml-auto`} onClick={()=>void copyCurrent()} aria-label={`Copiar código ${tab.toUpperCase()}`}>{copiedTab===tab?<Check className="h-3.5 w-3.5"/>:<Copy className="h-3.5 w-3.5"/>} {copiedTab===tab?'Copiado':`Copiar ${tab.toUpperCase()}`}</button></div>
        {tabs.map(t=><div key={t} hidden={tab!==t} style={{height}}><Editor lang={t} value={source[t]} onEdit={edit}/></div>)}
      </div>
      <div className={`min-w-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-slate-950 ${layout==='code'?'hidden':onlyView||result?'flex':'hidden lg:flex'}`}>
        <div className="flex h-12 items-center justify-between px-3 text-xs"><strong>Vista previa</strong>
          {!onlyView && <button className={button.ghost} onClick={()=>setConsoleOpen(!consoleOpen)}>{showConsole?'Ocultar consola':`Consola (${lines.length})`}</button>}
          {document.fullscreenEnabled && <button className={button.ghost} onClick={()=>void viewport.current?.requestFullscreen().catch(()=>setMessage('Usa Solo vista previa en este navegador.'))}>Pantalla completa</button>}
        </div>
        <div style={{height}}>
          <div ref={viewport} className={showConsole?'h-[73%]':'h-full'}>{run?<Preview key={run.id} run={run} append={append} storage={storage}/>:<p className="p-5">Pulsa Ejecutar para iniciar la vista previa.</p>}</div>
          <div className={`${showConsole?'flex':'hidden'} h-[27%] flex-col px-3`}>
            <div className="flex items-center justify-between text-xs"><strong>Consola · {lines.length}</strong><button className={button.ghost} onClick={()=>setLines([])}>Limpiar</button></div>
            <div className="min-h-0 overflow-auto break-all font-mono text-xs">{lines.map((line,i)=><p key={i} className={line.level==='error'?'text-rose-300':line.level==='warn'?'text-amber-300':'text-teal-200'}>{line.level} › {line.text}</p>)}</div>
          </div>
        </div>
      </div>
    </div>
    <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-400"><span role="status">{saved}</span>
      <span className={size>=draftLimit*.8?'text-amber-300':''}>Código: {Math.ceil(size/1024)} / 1024 KiB</span>
      <span>Ctrl/⌘ + Enter: ejecutar · Ctrl/⌘ + S: guardar · Esc y Tab: salir del editor</span>
    </div>
    {message && <p className="break-words text-amber-200" role="status">{message}</p>}
    <details className="rounded-xl border border-white/10 p-3">
      <summary className="cursor-pointer font-medium">Clases CSS y bibliotecas · {Object.keys(libs).length} activas</summary>
      <div className="mt-3 flex flex-wrap gap-2">{Object.entries(snippets).map(([name,rule])=><button key={name} className={button.secondary} disabled={source.css.includes(rule)} onClick={()=>{edit('css',`${source.css}\n${rule}\n`);setTab('css');setResult(false);}}>+ .{name}</button>)}</div>
      <p className="my-3 text-xs">Descarga opcional desde jsDelivr. El código se ejecuta solo en la vista previa. Reactiva las bibliotecas al volver. Máximo 512 KiB por archivo.</p>
      <div className="flex flex-wrap gap-2">{packages.map(p=><button className={button.secondary} disabled={busy} key={p.file} onClick={()=>void toggle(p.file)}>{libs[p.file]?'Quitar':'+ '}{' '}{p.name}</button>)}
        <button className={button.ghost} disabled={busy} onClick={async()=>{
          try {await window.caches?.delete(cacheName);setLibs({});setMessage('Caché del editor vaciada.');}
          catch {setMessage('No se pudo limpiar la caché.');}
        }}>Limpiar caché del editor</button>
      </div>
      <p className={`mt-2 text-xs ${pressure>=.8?'text-amber-300':''}`}>Bibliotecas activas: {Math.ceil(Object.values(libs).reduce((n,v)=>n+bytes(v),0)/1024)} KiB · {usage.quota?`Cuota estimada del sitio: ${(pressure*100).toFixed(1)} % usada`:'Cuota no disponible'} {pressure>=.8?'· Poco espacio, exporta una copia.':''}</p>
    </details>
    <div className="flex flex-wrap gap-2">
      <label className={`${button.secondary} relative cursor-pointer overflow-hidden focus-within:ring-2`}>Importar archivo<input type="file" accept=".html,.css,.js,.json" className="absolute inset-0 w-full opacity-0" onChange={e=>{const f=e.target.files?.[0];if(f)void importFile(f);e.target.value='';}}/></label>
      <button className={button.secondary} onClick={()=>void download('json')}>Guardar JSON</button>
      <button className={button.secondary} onClick={()=>void download('html')}>Descargar HTML</button>
      <button className={button.primary} onClick={()=>void download('zip')}>ZIP + Node.js</button>
      <button className={button.ghost} onClick={()=>{if(confirm('¿Sustituir el código por el ejemplo?')) {setSource(examples);setLibs({});setAuto(true);}}}>Ejemplo</button>
    </div>
    <p className="text-xs leading-relaxed text-slate-400">Admite HTML completo o fragmentos. Usa CSS y JS para styles.css y app.js. La vista usa almacenamiento temporal aislado de 512 KiB por pestaña; se pierde al cerrar o recargar. El código del borrador se comparte entre pestañas. Para usar Node.js localmente, extrae el ZIP y ejecuta <code>npm start</code>. Fuera de esta vista el código exportado no está aislado.</p>
  </section>;
}
