import {useCallback,useEffect,useRef,useState} from 'react';
import type {EditorView} from '@codemirror/view';
import {ArrowLeft,FolderOpen,Play,Square,Maximize2,Search,Copy,X} from 'lucide-react';
import {CodeEditor} from '../../common/CodeEditor';
import {copyText} from '../../../services/clipboard';
import {downloadService} from '../../../services/downloadService';
import {draftKey,draftLimit,bytes,standalone,projectZip,getPackage,packages,type Source} from '../../../services/webStudio';
import {compile,demo,icon,insertSvg,modes,names,readStudio,splitDocument,type FileKey,type Files} from '../../../services/studioFiles';
import {webIssues} from '../../../services/webIssues';
import './WebStudio.css';

const keys=Object.keys(names) as FileKey[];
const tw=packages.find(p=>p.name==='Tailwind CSS')!.file;
const htmlBase='<!doctype html>\n<html lang="es"><head><meta charset="utf-8"></head><body>Hola</body></html>';
const htmlCard='<article class="rounded-xl bg-indigo-600 text-white p-6">Tarjeta</article>';
const cssFlex='.fila { display:flex; gap:1rem; align-items:center; }';
const cssGrid='.grid { display:grid; grid-template-columns:repeat(2,1fr); gap:1rem; }';
const jsFetch="fetch('/datos.json').then(r=>r.json()).then(console.log).catch(console.error);";
const snippets:{name:string;keys:FileKey[];text:(single:boolean)=>string}[] = [
  {name:'HTML5',keys:['single'],text:()=>htmlBase},
  {name:'Tarjeta',keys:['single','html'],text:()=>htmlCard},
  {name:'SVG',keys:['single','html','svg'],text:()=>icon},
  {name:'Flexbox',keys:['single','css'],text:single=>single?`<style>\n${cssFlex}\n</style>`:cssFlex},
  {name:'Grid',keys:['single','css'],text:single=>single?`<style>\n${cssGrid}\n</style>`:cssGrid},
  {name:'Fetch',keys:['single','js'],text:single=>single?`<script>\n${jsFetch}\n</script>`:jsFetch},
];
type Run={source:Source;libraries:string[];id:number};
type Log={level:string;text:string;time:string};
function hasDraft(){try{return !!localStorage.getItem(draftKey);}catch{return false;}}

export default function WebStudio({onBack}:{onBack:()=>void}){
  const [files,setFiles]=useState<Files>(demo);
  const [mode,setMode]=useState(0);
  const [tab,select]=useState<FileKey>('single');
  const [pane,show]=useState('Vista previa');
  const [layout,dock]=useState(innerWidth<=800?'Código':'Ambos');
  const [width,resize]=useState(48);
  const [device,setDevice]=useState('100%');
  const [auto,setAuto]=useState(true);
  const [run,setRun]=useState<Run|null>(null);
  const [logs,log]=useState<Log[]>([]);
  const [filter,setFilter]=useState('Todos');
  const [notice,tell]=useState('Edición local');
  const [cursor,position]=useState('Lín. 1, col. 1');
  const [libs,setLibs]=useState<Record<string,string>>({});
  const [busy,loading]=useState(false);
  const [query,search]=useState('');
  const [stored,mark]=useState(hasDraft);
  const [persist,remember]=useState(false);
  const storage=useRef('[]');
  const edited=useRef<'single'|'separate'|null>(null);
  const sequence=useRef(0);
  const frame=useRef<HTMLIFrameElement>(null);
  const port=useRef<MessagePort|null>(null);
  const root=useRef<HTMLElement>(null);
  const drawer=useRef<HTMLDialogElement>(null);
  const palette=useRef<HTMLDialogElement>(null);
  const libraries=useRef<HTMLDialogElement>(null);
  const editors={single:useRef<EditorView>(null),html:useRef<EditorView>(null),css:useRef<EditorView>(null),js:useRef<EditorView>(null),svg:useRef<EditorView>(null)};
  const project={files,workspaceMode:['single','multi','grid','html-svg'][mode],libraries:Object.keys(libs)};
  const raw=JSON.stringify(project);
  const size=bytes(raw);
  const active=mode===0?'single':tab;
  const svg=mode===0?(splitDocument(files.single).svg||files.svg):files.svg;
  function change(n:number,k:FileKey='html'){
    if((n===0)!==(mode===0)){
      if(edited.current==='single'&&n!==0){
        setFiles(old=>({...old,...splitDocument(old.single)}));edited.current=null;
      }else if(edited.current==='separate'&&n===0){
        setFiles(old=>({...old,single:standalone(compile(old,false),[])}));edited.current=null;
      }
    }
    setMode(n);select(n===0?'single':k);drawer.current?.close();
  }
  function save(){
    if(!persist&&hasDraft()&&!confirm('¿Reemplazar el borrador del navegador?'))return;
    try{
      if(size>draftLimit)throw Error();
      localStorage.setItem(draftKey,raw);mark(true);remember(true);tell('Guardado local · automático');
    }catch{tell('No se pudo guardar. Exporta JSON.');}
  }
  useEffect(()=>{
    if(!persist)return;
    const timer=setTimeout(()=>{
      try{
        if(bytes(raw)>draftLimit)throw Error();
        localStorage.setItem(draftKey,raw);
      }catch{remember(false);tell('No se guardó. Exporta JSON.');}
    },400);
    return ()=>clearTimeout(timer);
  },[raw,persist]);
  useEffect(()=>{
    function conflict(e:StorageEvent){
      if(e.key===draftKey){remember(false);mark(!!e.newValue);tell('Cambios en otra pestaña · guardado en pausa');}
    }
    addEventListener('storage',conflict);
    return ()=>removeEventListener('storage',conflict);
  },[]);
  const build=useCallback(()=>{
    const source=compile(files,mode===0);
    const scripts:string[]=[];
    for(const [file,text] of Object.entries(libs)){
      if(file.endsWith('.css'))source.css=text+'\n'+source.css;
      else scripts.push(text);
    }
    return {source,libraries:scripts};
  },[files,mode,libs]);
  const execute=useCallback(()=>{
    if(size>draftLimit){tell('Reduce el proyecto a 1 MiB');return;}
    log([]);setRun({...build(),id:++sequence.current});
  },[size,build]);
  useEffect(()=>{
    if(!auto)return;
    const timer=setTimeout(execute,420);
    return ()=>clearTimeout(timer);
  },[execute,auto]);
  useEffect(()=>{
    if(!run)return;
    const nonce=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    function connect(e:MessageEvent){
      if(e.source!==frame.current?.contentWindow||e.origin!=='null'||e.data?.studio!==nonce||!e.ports[0])return;
      removeEventListener('message',connect);
      const channel=port.current=e.ports[0];
      channel.onmessage=({data})=>{
        if(typeof data?.storage==='string'&&data.storage.length<=524288)storage.current=data.storage;
        if(typeof data?.text==='string'&&typeof data.level==='string'){
          const line={text:data.text.slice(0,2000),level:data.level,time:new Date().toLocaleTimeString()};
          log(old=>[...old.slice(-199),line]);
        }
      };
      channel.postMessage({...run!.source,libraries:run!.libraries,storage:storage.current});
    }
    addEventListener('message',connect);
    frame.current!.src=`/studio/frame.html#${nonce}`;
    return ()=>{removeEventListener('message',connect);port.current?.close();port.current=null;};
  },[run]);
  function stop(){setAuto(false);setRun(null);}
  function edit(k:FileKey,text:string){
    edited.current=k==='single'?'single':'separate';
    setFiles(old=>k==='single'?{...old,single:text,svg:splitDocument(text).svg}:{...old,[k]:text});
  }
  function sync(){
    if(!confirm(`¿Reemplazar ${mode?'el documento único':'los archivos separados'} con la edición actual?`))return;
    setFiles(mode?{...files,single:standalone(compile(files,false),[])}:{...files,...splitDocument(files.single)});
    edited.current=null;
    setMode(mode?0:1);select(mode?'single':'html');drawer.current?.close();
  }
  function format(){edit(active,files[active].replace(/[ \t]+$/gm,'').trimEnd()+'\n');}
  function insert(text:string){
    const cm=editors[active].current;
    if(!cm)return;
    const {from,to}=cm.state.selection.main;
    cm.dispatch({changes:{from,to,insert:text},selection:{anchor:from+text.length}});cm.focus();
  }
  function find(){
    const cm=editors[active].current;
    if(!cm)return;
    cm.focus();
    cm.contentDOM.dispatchEvent(new KeyboardEvent('keydown',{key:'f',code:'KeyF',ctrlKey:true,bubbles:true,cancelable:true}));
  }
  async function toggle(file:string){
    if(busy)return;
    loading(true);
    try{
      const next={...libs};
      if(file in next)delete next[file];
      else next[file]=await getPackage(file,true);
      setLibs(next);
    }catch(e){alert(String(e));}finally{loading(false);}
  }
  async function load(text:string,ext='json'){
    try{
      const data=ext==='json'?readStudio(text):ext==='html'||ext==='txt'?{files:splitDocument(text),mode:0,libraries:[] as string[]}:{files:{...files,[ext]:text},mode:1,libraries:Object.keys(libs)};
      if(bytes(JSON.stringify(data.files))>draftLimit)throw Error('Máximo 1 MiB');
      if(files!==demo&&!confirm('¿Reemplazar la edición actual?'))return;
      stop();remember(false);storage.current='[]';log([]);setLibs({});
      edited.current=data.mode===0?'single':'separate';
      setFiles(data.files);change(data.mode,['css','js','svg'].includes(ext)?ext as FileKey:'html');
      let failed=0;
      if(data.libraries.length){
        loading(true);
        const restored:Record<string,string>={};
        await Promise.all(data.libraries.map(async file=>{
          try{restored[file]=await getPackage(file,true);}catch{failed++;}
        }));
        setLibs(restored);loading(false);
      }
      tell(failed?'En pausa · alguna biblioteca no se pudo descargar':'En pausa · pulsa Ejecutar para ver el resultado');
    }catch(e){loading(false);tell(String(e));}
  }
  async function download(type:string){
    try{
      const result=build();
      const fresh=edited.current==='separate'?{...project,files:{...files,single:standalone(compile(files,false),[])}}:project;
      const blob=type==='zip'?await projectZip(result.source,result.libraries,svg,fresh):
        type==='html'?new Blob([standalone(result.source,result.libraries)],{type:'text/html'}):new Blob([JSON.stringify(fresh)],{type:'application/json'});
      downloadService.downloadBlob(blob,'proyecto.'+type);
    }catch(e){tell(String(e));}
  }
  function template(i:number){
    if(!confirm('¿Sustituir el proyecto actual?'))return;
    remember(false);storage.current='[]';setLibs({});setAuto(true);edited.current=null;
    const html=['',htmlCard,'<div id="svgSlot"></div>',htmlBase][i];
    const next=i===0?demo:splitDocument(html);
    if(i===2){next.svg=icon;next.js="document.querySelector('svg').onclick=e=>e.target.setAttribute('fill','coral');";next.single=standalone(compile(next,false),[]);}
    setFiles(next);change(i===2?3:0);
    if(i===1){loading(true);getPackage(tw,true).then(text=>setLibs({[tw]:text})).catch(e=>tell(String(e))).finally(()=>loading(false));}
  }
  const actions:[string,string,()=>void][]=[
    ...modes.map((m,i):[string,string,()=>void]=>[m,`Alt+${i+1}`,()=>change(i)]),
    ['Ejecutar','Ctrl+Enter',execute],['Guardar','Ctrl+s',save],['Tailwind CSS','Alt+t',()=>void toggle(tw)],
    ['Formatear','Alt+f',format],['Sincronizar','Alt+s',sync],['ZIP + Node.js','Alt+z',()=>void download('zip')],
    ['Limpiar consola','',()=>log([])],['Restablecer vista','',()=>{resize(48);dock('Ambos');show('Vista previa');}],
  ];
  useEffect(()=>{
    function shortcut(e:KeyboardEvent){
      if(document.querySelector('dialog[open]'))return;
      const key=(e.ctrlKey||e.metaKey?'Ctrl+':e.altKey?'Alt+':'')+e.key;
      const fn=key==='Ctrl+p'?()=>palette.current?.showModal():actions.find(a=>a[1]===key)?.[2];
      if(fn){e.preventDefault();fn();}
    }
    addEventListener('keydown',shortcut,true);
    return ()=>removeEventListener('keydown',shortcut,true);
  });
  const tabs=keys.map(k=><button key={k} aria-pressed={active===k} onClick={()=>change(k==='single'?0:1,k)}><i data-file={k}/>{names[k]}</button>);
  const close=(title:string)=><div className="ws-bar"><strong>{title}</strong><button aria-label="Cerrar" onClick={e=>e.currentTarget.closest('dialog')?.close()}><X size={15}/></button></div>;
  return <section className="ws" ref={root}>
    <div className="ws-bar">
      <button aria-label="Volver" onClick={onBack}><ArrowLeft size={16}/></button>
      <button onClick={()=>drawer.current?.showModal()}><FolderOpen size={15}/>Archivos</button>
      <strong>Code Studio</strong>
      <button className="ws-run" onClick={execute}><Play size={13}/>Ejecutar</button>
      <button onClick={stop}><Square size={12}/>Detener</button>
      <label><input type="checkbox" checked={auto} onChange={()=>setAuto(!auto)}/>Automático</label>
      <button onClick={save}>Guardar</button>
      <button onClick={()=>window.open('/tools/web-studio?workspace=full','_blank','noopener,noreferrer')}>Nueva pestaña ↗</button>
      <button aria-label="Pantalla completa" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});else void root.current?.requestFullscreen().catch(()=>{});}}><Maximize2 size={15}/></button>
    </div>
    <div className="ws-bar">
      {modes.map((m,i)=><button key={m} aria-pressed={i===mode} onClick={()=>change(i,mode===i&&i!==0?tab:'html')}>{m}</button>)}
      <label><input type="checkbox" disabled={busy} checked={!!libs[tw]} onChange={()=>toggle(tw)}/>Tailwind CSS</label>
      <button onClick={format}>Formatear</button><button onClick={sync}>Sincronizar</button>
      <button onClick={()=>palette.current?.showModal()}>Comandos · Ctrl P</button>
      <label>División <input type="range" min="25" max="75" value={width} onChange={e=>resize(+e.target.value)}/>{width}%</label>
    </div>
    <div className="ws-work">
      <div className="ws-pane" hidden={!['Ambos','Código'].includes(layout)} style={{flex:layout==='Ambos'?`0 0 ${width}%`:1}}>
        <div className="ws-bar">{tabs}<button aria-label="Buscar" onClick={find}><Search size={14}/></button><button aria-label="Copiar" onClick={async()=>tell(await copyText(files[active])?'Copiado':'No se pudo copiar')}><Copy size={14}/></button></div>
        <div className="ws-bar ws-snips">Insertar {snippets.filter(s=>s.keys.includes(active)).map(s=><button key={s.name} onClick={()=>insert(s.text(active==='single'))}>{s.name}</button>)}</div>
        <div className="ws-edit" data-mode={mode}>
          {(mode===2?keys.slice(1):mode===3?['html','svg'] as FileKey[]:[active]).map(k=>{
            const lang=k==='js'||k==='css'?k:'html';
            return <div key={k} onFocus={()=>select(k)}>
              <small>{names[k]} · {files[k].split('\n').length} líneas</small>
              <CodeEditor className="ws-code" editorRef={editors[k]} language={lang} value={files[k]} onChange={s=>edit(k,s)} ariaLabel={names[k]} onCursor={position} issues={webIssues(lang,files[k])}/>
            </div>;
          })}
        </div>
        <small>{cursor} · {(size/1024).toFixed(1)} / 1024 KiB · Ctrl + Enter para ejecutar</small>
      </div>
      {layout==='Ambos'&&<div className="ws-grip" onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={e=>{
        if(!e.currentTarget.hasPointerCapture(e.pointerId))return;
        const r=e.currentTarget.parentElement!.getBoundingClientRect();
        resize(Math.round(Math.max(25,Math.min(75,100*(e.clientX-r.left)/r.width))));
      }}/>}
      <div className="ws-pane" hidden={layout==='Código'}>
        <div className="ws-bar">
          {['Vista previa','Consola','SVG Canvas'].map(p=><button key={p} aria-pressed={p===pane} onClick={()=>show(p)}>{p}{p==='Consola'?` ${logs.length}`:''}</button>)}
          {['100%','768px','375px'].map(d=><button key={d} aria-pressed={d===device} onClick={()=>setDevice(d)}>{d}</button>)}
          <button onClick={execute} aria-label="Recargar">↻</button>
        </div>
        <div className="ws-stage" hidden={pane!=='Vista previa'}>
          {run?<iframe key={run.id} title="Resultado del prototipo" style={{width:device}} sandbox="allow-scripts" ref={frame} referrerPolicy="no-referrer"/>:
            <div className="ws-paused"><strong>Vista previa en pausa</strong><p>El código está listo. Ejecuta para verlo o actualizarlo.</p><button className="ws-run" onClick={execute}><Play size={14}/>Ejecutar vista previa</button></div>}
        </div>
        {pane==='SVG Canvas'&&<>
          <button disabled={!svg} onClick={()=>edit(mode?'html':'single',insertSvg(mode?files.html:files.single,svg))}>Insertar SVG en HTML</button>
          <div className="ws-stage">{svg?<img alt="Vista SVG" src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}/>:'Sin SVG'}</div>
        </>}
        {pane==='Consola'&&<>
          <div className="ws-bar">{['Todos','log','info','warn','error'].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}<button onClick={()=>log([])}>Limpiar</button></div>
          <div className="ws-log">{logs.length===0&&'La consola está vacía.'}{logs.map((l,i)=>(filter==='Todos'||l.level===filter)&&<p key={i} data-level={l.level}>{l.time} · {l.level} › {l.text}</p>)}</div>
          <form className="ws-bar" onSubmit={e=>{e.preventDefault();const input=e.currentTarget.elements.namedItem('expression') as HTMLInputElement;if(port.current){port.current.postMessage({expression:input.value});input.value='';}}}>
            <input name="expression" placeholder="Expresión · document.title" required/><button type="submit" disabled={!run}>Evaluar</button>
          </form>
        </>}
      </div>
    </div>
    <div className="ws-bar">
      <button onClick={()=>libraries.current?.showModal()}>Bibliotecas · {Object.keys(libs).length}</button>
      <label>Importar<input className="sr-only" type="file" accept=".html,.css,.js,.svg,.txt,.json" onChange={async e=>{
        const f=e.target.files?.[0];e.target.value='';
        if(f&&f.size<=draftLimit)void load(await f.text(),f.name.split('.').pop()?.toLowerCase());else tell('Máximo 1 MiB');
      }}/></label>
      <button onClick={()=>download('json')}>Guardar JSON</button><button onClick={()=>download('html')}>Descargar HTML</button><button className="ws-run" onClick={()=>download('zip')}>ZIP + Node.js</button>
      <span role="status">{notice}</span>
    </div>
    <nav className="ws-bar">{['Código','Ambos','Vista previa','Consola'].map(p=><button key={p} aria-pressed={layout===p} onClick={()=>{dock(p);if(p!=='Código')show(p==='Consola'?p:'Vista previa');}}>{p}</button>)}</nav>
    <dialog ref={drawer}>{close('Explorador')}{tabs}
      <h3>Plantillas</h3>{['Hola mundo','Tarjeta Tailwind','SVG interactivo','HTML básico'].map((s,i)=><button disabled={busy} key={s} onClick={()=>template(i)}>{s}</button>)}
      <h3>Borrador local</h3><p>Guardar activa el autoguardado durante esta sesión. Al volver, recupera el borrador aquí.</p>
      <button disabled={!stored} onClick={()=>void load(localStorage.getItem(draftKey)??'')}>Recuperar borrador</button>
      <button disabled={!stored} onClick={()=>{if(confirm('¿Eliminar el borrador guardado?')){remember(false);localStorage.removeItem(draftKey);mark(false);tell('Borrador eliminado');}}}>Eliminar borrador</button>
    </dialog>
    <dialog ref={palette}>{close('Comandos y atajos')}<input placeholder="Buscar comando" value={query} onChange={e=>search(e.target.value)}/>
      {actions.filter(([label])=>label.toLowerCase().includes(query.toLowerCase())).map(([label,key,fn])=><button key={label} onClick={()=>{palette.current?.close();fn();}}>{label}<kbd>{key}</kbd></button>)}
    </dialog>
    <dialog ref={libraries}>{close('Bibliotecas y CSS')}<p>Se descargan de jsDelivr y se ejecutan en la vista aislada. Activa solo código de confianza.</p>
      {packages.map(p=><label key={p.file}><input disabled={busy} type="checkbox" checked={!!libs[p.file]} onChange={()=>toggle(p.file)}/>{p.name}</label>)}
      <form onSubmit={e=>{e.preventDefault();const field=e.currentTarget.elements.namedItem('url') as HTMLInputElement;const prefix='https://cdn.jsdelivr.net/npm/';if(field.value.startsWith(prefix)){const file=field.value.slice(prefix.length);field.value='';void toggle(file);}else alert('Usa '+prefix);}}>
        <input name="url" type="url" required placeholder="https://cdn.jsdelivr.net/npm/paquete@1.0.0/app.js"/><button type="submit" disabled={busy}>Añadir CDN</button>
      </form>
      {Object.keys(libs).filter(f=>!packages.some(p=>p.file===f)).map(f=><button key={f} onClick={()=>toggle(f)}>× {f}</button>)}
    </dialog>
  </section>;
}
