import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {CodeEditor,type CodeEditorJump} from '../../common/CodeEditor';
import {compose,initial,parseProject,safeLink,templates,type Project} from '../../../services/cv';
import type {EditorView} from '@codemirror/view';
import './CvStudio.css';
import {downloadService} from '../../../services/downloadService';
import {workspaceButton as btn} from '../workspace/workspaceStyles';
import {useScrollLock} from '../../../hooks/useModalBehavior';

const key='velyxora.cv.v1';
function read(){
  try{return parseProject(localStorage.getItem(key)??'');}catch{return initial;}
}
async function photo(file:File){
  if(file.size>8000000||!['image/png','image/webp','image/jpeg'].includes(file.type))throw Error('Usa PNG, JPEG o WebP de hasta 8 MB.');
  const image=await createImageBitmap(file);
  try{
    const c=document.createElement('canvas');
    const k=Math.min(1,800/Math.max(image.width,image.height));
    c.width=Math.max(1,Math.round(image.width*k));c.height=Math.max(1,Math.round(image.height*k));
    const ctx=c.getContext('2d')!;
    ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
    ctx.drawImage(image,0,0,c.width,c.height);
    return c.toDataURL('image/jpeg',.88);
  }finally{image.close();}
}
type Result=Awaited<ReturnType<typeof compose>>;
const field='min-w-0 rounded-lg bg-slate-800 px-2 py-2 text-white';
export default function CvStudio({standalone=false,onBack}:{standalone?:boolean;onBack?:()=>void}){
  const [p,set]=useState<Project>(read);
  const [layout,render]=useState<{project:Project;result:Result}>();
  const [error,fail]=useState('');
  const [notice,tell]=useState('');
  const [full,expand]=useState(false);
  const [conflict,warn]=useState(false);
  const [mode,view]=useState(()=>window.innerWidth<700?2:0);
  const [cursor,position]=useState('Lín. 1, col. 1');
  const [split,resize]=useState(46);
  const editor=useRef<EditorView|null>(null);
  const search=useRef<HTMLInputElement>(null);
  const guide=useRef<HTMLDialogElement>(null);
  const link=useRef<HTMLDialogElement>(null);
  const [label,setLabel]=useState('');
  const [url,setUrl]=useState('');
  const [zoom,scale]=useState(100);
  const [jump,go]=useState<CodeEditorJump|null>(null);
  const [busy,upload]=useState(false);
  const root=useRef<HTMLElement>(null);
  const preview=useRef<HTMLDivElement>(null);
  const t=templates[p.theme];
  const result=layout?.project===p?layout.result:undefined;
  const large=standalone||full;
  useScrollLock(full);
  useEffect(()=>{
    function handle(e:KeyboardEvent){
      if(guide.current?.open||link.current?.open||!(e.ctrlKey||e.metaKey))return;
      if(e.key.toLowerCase()==='k'){e.preventDefault();search.current?.focus();}
      if(e.key.toLowerCase()==='s'){e.preventDefault();if(!conflict)save(p);}
    }
    document.addEventListener('keydown',handle);
    return ()=>document.removeEventListener('keydown',handle);
  },[p,conflict]);
  useEffect(()=>{
    const exit=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!guide.current?.open&&!link.current?.open)expand(false);};
    const sync=()=>expand(document.fullscreenElement===root.current);
    const changed=(e:StorageEvent)=>{if(e.key===key)warn(true);};
    window.addEventListener('storage',changed);document.addEventListener('fullscreenchange',sync);
    document.addEventListener('keydown',exit);
    return ()=>{
      window.removeEventListener('storage',changed);document.removeEventListener('fullscreenchange',sync);
      document.removeEventListener('keydown',exit);
    };
  },[]);
  useEffect(()=>{
    let current=true;
    fail('');
    const timer=setTimeout(()=>{
      compose(p).then(result=>{if(current)render({project:p,result});})
        .catch(e=>{if(current)fail(e.message);});
    },180);
    return ()=>{current=false;clearTimeout(timer);};
  },[p]);
  function save(project:Project){
    try{localStorage.setItem(key,JSON.stringify(project));tell('Borrador guardado en este navegador');return true;}
    catch{tell('Sin espacio local. Descarga el proyecto.');return false;}
  }
  function update(project:Project){
    set(project);
    if(!conflict)save(project);
  }
  function jumpTo(line:number){
    if(mode===2)view(0);
    go({line,nonce:Date.now()});
  }
  function add(text:string,inline=false){
    const cm=editor.current;
    if(!cm)return;
    const {from,to}=cm.state.selection.main;
    const end=cm.state.doc.lineAt(to).to;
    const start=inline?from:end;
    const insert=inline?text:(cm.state.doc.lineAt(end).length?'\n':'')+text;
    cm.dispatch({changes:{from:start,to:inline?to:end,insert},selection:{anchor:start+insert.length},scrollIntoView:true});
    cm.focus();
  }
  function find(){
    const cm=editor.current;
    const query=search.current?.value.trim().toLowerCase();
    if(!cm||!query)return;
    const text=p.source.toLowerCase();
    let at=text.indexOf(query,cm.state.selection.main.to);
    if(at<0)at=text.indexOf(query);
    if(at<0){tell('Sin coincidencias');return;}
    if(mode===2)view(1);
    requestAnimationFrame(()=>cm.dispatch({selection:{anchor:at,head:at+query.length},scrollIntoView:true}));
  }
  async function open(file:File,image:boolean){
    upload(true);
    try{
      if(image){
        if(Object.keys(p.images).length>=10)throw Error('Máximo 10 imágenes.');
        let n=1;
        while(p.images[`foto${n}`])n++;
        const images={...p.images,[`foto${n}`]:await photo(file)};
        if(JSON.stringify(images).length>2600000)throw Error('Reduce el tamaño de las imágenes.');
        update({...p,images});
      }else{
        if(file.size>3000000)throw Error('El proyecto supera 3 MB.');
        const loaded=parseProject(await file.text());
        const images:Record<string,string>={};
        for(const [id,data] of Object.entries(loaded.images)){
          const bytes=Uint8Array.from(atob(data.slice(23)),c=>c.charCodeAt(0));
          images[id]=await photo(new File([bytes],id,{type:'image/jpeg'}));
        }
        if(confirm('¿Sustituir el borrador actual?'))update({...loaded,images});
      }
    }catch(e){tell(e instanceof Error?e.message:'Archivo no válido.');}
    finally{upload(false);}
  }
  function picker(image:boolean){
    return <label className={`${btn.secondary} relative`}>{image?'Subir imagen':'Abrir proyecto'}
      <input type="file" disabled={busy} aria-label={image?'Subir imagen':'Abrir proyecto'} accept={image?'image/png,image/jpeg,image/webp':'.json'}
        className="absolute inset-0 w-full cursor-pointer opacity-0" onChange={e=>{
          const file=e.target.files?.[0];e.target.value='';if(file)void open(file,image);
        }}/>
    </label>;
  }
  async function fullscreen(){
    if(document.fullscreenElement){await document.exitFullscreen();return;}
    if(full){expand(false);return;}
    try{await root.current!.requestFullscreen();}catch{expand(true);}
  }
  const lines=p.source.split('\n');
  const content=<section ref={root} className={`vx-cv ${large?'cv-full':''}`}>
    <header className="cv-row">
      {onBack&&<button aria-label="Regresar" title="Regresar" onClick={onBack}>←</button>}
      <button aria-label="Guía y atajos" onClick={()=>guide.current?.showModal()}>☰</button>
      <strong>vely<span>xora</span> · CV Studio</strong>
      <input ref={search} type="search" placeholder="Buscar en el CV · Ctrl K" aria-label="Buscar en el CV" onKeyDown={e=>{if(e.key==='Enter')find();}}/>
      <button onClick={find} aria-label="Buscar siguiente">Buscar</button>
      <button disabled={conflict} onClick={()=>save(p)}>Guardar</button>
    </header>
    <div className="cv-row cv-actions">
      <select className={field} aria-label="Plantilla" value={p.theme} onChange={e=>update({...p,theme:+e.target.value})}>
        {templates.map((v,i)=><option key={v.name} value={i}>{v.name}</option>)}
      </select>
      <button className={btn.ghost} onClick={fullscreen}>{full?'Salir de pantalla completa':'Pantalla completa'}</button>
      {standalone?<a className={btn.ghost} href="/tools/cv-studio">Volver a VELYXORA</a>:
        <button className={btn.ghost} disabled={conflict} onClick={()=>{if(save(p))window.open('/tools/cv-studio?workspace=full','_blank','noopener,noreferrer');}}>Abrir en pestaña ↗</button>}
      <button className={btn.ghost} onClick={()=>{if(confirm('¿Reemplazar el borrador por el ejemplo?'))update(initial);}}>Ejemplo</button>
      <button className={btn.ghost} onClick={()=>{if(confirm('¿Vaciar el proyecto?'))update({...initial,source:''});}}>Nuevo</button>
      {picker(false)}
      <button className={btn.secondary} onClick={()=>downloadService.downloadBlob(new Blob([JSON.stringify(p)],{type:'application/json'}),'curriculum.cv.json')}>Exportar .json</button>
    </div>
    <nav className="cv-row cv-modes" aria-label="Vista del CV">
      {['Ambos','Editor','Vista previa'].map((name,i)=><button key={name} aria-pressed={mode===i} onClick={()=>view(i)}>{name}</button>)}
      <div className="grow"/>
      <button className={btn.primary} disabled={!result||!!result.issues.length||!p.source.trim()} onClick={async()=>{
        if(result)downloadService.downloadBlob(await result.save(),'curriculum.pdf');
      }}>Descargar PDF</button>
    </nav>
    {conflict&&<div className="bg-amber-900/30 p-2">Otra pestaña modificó el borrador. Guardado en pausa.
      <button className={btn.secondary} onClick={()=>{set(read());warn(false);}}>Cargar cambios</button>
      <button className={btn.ghost} onClick={()=>{if(confirm('¿Sobrescribir el otro borrador?')&&save(p))warn(false);}}>Conservar este</button>
    </div>}
    <div className="cv-work">
      <fieldset hidden={mode===2} disabled={busy} className="cv-pane" style={{flexBasis:mode===0?`${split}%`:'100%'}}>
        <div className="cv-row cv-quick">
          <select className={`${field} max-w-full`} aria-label="Ir a sección" value="" onChange={e=>jumpTo(+e.target.value)}>
            <option disabled value="">Ir a sección</option>
            {lines.map((s,i)=>s.startsWith('#')||s==='---'?<option key={i} value={i+1}>{i+1} · {s}</option>:null)}
          </select>
          <button className={btn.ghost} onClick={()=>add('## Nueva sección\nDescripción')}>+ Sección</button>
          <button onClick={()=>{
            const selection=editor.current?.state.selection.main;
            setLabel(selection?p.source.slice(selection.from,selection.to):'');
            setUrl('');link.current?.showModal();
          }}>+ Enlace</button>
          <button onClick={()=>add('### Cargo | Empresa | Fecha\n- Logro')}>+ Experiencia</button>
          <button onClick={()=>add('- Nueva viñeta')}>+ Viñeta</button>
          <button onClick={()=>add('@skill Categoría :: Detalle')}>+ Skill</button>
          <button onClick={()=>add('@pagina\n## Nueva página')}>+ Página</button>
          {picker(true)}
        </div>
        {!!Object.keys(p.images).length&&<div className="cv-row">{Object.entries(p.images).map(([id,url])=><div key={id} className="flex items-center gap-2">
          <img src={url} alt={id} className="h-10 w-10 rounded object-contain"/>
          <button className={btn.secondary} onClick={()=>add('@'+id)}>Insertar @{id}</button>
          <button className={btn.ghost} onClick={()=>{
            if(!confirm('¿Quitar la imagen y sus referencias?'))return;
            const images={...p.images};delete images[id];
            update({...p,images,source:lines.filter(s=>s.trim()!=='@'+id).join('\n')});
          }}>Quitar</button>
        </div>)}</div>}
        <div className={`min-h-0 flex-1 ${busy?'pointer-events-none':''}`}>
          <CodeEditor language="cv" editorRef={editor} onCursor={position} ariaLabel="Código del CV" value={p.source} onChange={source=>update({...p,source})} jump={jump}
            issues={result?.issues.slice(0,30).map(v=>({...v,severity:'error' as const}))}/>
        </div>
        <small>{cursor} · {p.source.match(/\S+/g)?.length??0} palabras</small>
      </fieldset>
      {mode===0&&<button className="cv-divider" aria-label="Ajustar paneles" onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={e=>{
          if(!e.currentTarget.hasPointerCapture(e.pointerId))return;
          const rect=e.currentTarget.parentElement!.getBoundingClientRect();
          resize(Math.max(28,Math.min(72,100*(e.clientX-rect.left)/rect.width)));
        }} onKeyDown={e=>{
          if(e.key==='ArrowRight'||e.key==='ArrowLeft')resize(Math.max(28,Math.min(72,split+(e.key==='ArrowRight'?2:-2))));
        }}/>}
      {mode!==1&&<div className="cv-pane flex-1">
        <div className="cv-row">
          <strong>● Vista en vivo · A4</strong>
          <select aria-label="Ir a página" value="" onChange={e=>preview.current?.children[+e.target.value]?.scrollIntoView({block:'nearest'})}>
            <option disabled value="">{layout?.result.pages.length??0} pág.</option>
            {layout?.result.pages.map((_,i)=><option key={i} value={i}>Página {i+1}</option>)}
          </select>
          <button aria-label="Alejar" onClick={()=>scale(Math.max(50,zoom-10))}>−</button>
          <button onClick={()=>scale(100)}>{zoom}%</button>
          <button aria-label="Acercar" onClick={()=>scale(Math.min(250,zoom+10))}>+</button>
          <button onClick={()=>scale(100)}>Ajustar</button>
        </div>
        <div ref={preview} className="cv-canvas">
        {layout?.result.pages.map((page,i)=><div key={i} className="mx-auto mb-4" style={{width:`${zoom}%`,maxWidth:8*zoom}}>
          <button className={btn.ghost} onClick={()=>jumpTo(page[0]?.line??lines.length)}>Página {i+1} · editar</button>
          <svg viewBox="0 0 595 842" className="block w-full bg-white shadow-lg" aria-label={`Página ${i+1}`} fontFamily={t.serif?'Times New Roman, serif':'Arial, sans-serif'}>
            <rect width={t.band} height="842" fill={t.color}/>
            {page.map((b,j)=>b.image?<image key={j} href={layout.project.images[b.image]} x={b.x} y={b.y} width={b.width} height={b.height}/>:
              b.href?<a key={j} href={b.href} target="_blank" rel="noopener noreferrer">
                <text x={b.x} y={b.y} fill={b.color} fontSize={b.height} fontWeight={b.bold?700:400} textDecoration="underline" textLength={b.width} lengthAdjust="spacingAndGlyphs">{b.text}</text>
              </a>:<text key={j} x={b.x} y={b.y} fill={b.color} fontSize={b.height} fontWeight={b.bold?700:400} textLength={b.width} lengthAdjust="spacingAndGlyphs"
                className="cursor-pointer" onClick={()=>jumpTo(b.line)}>{b.text}</text>)}
          </svg>
        </div>)}
        </div>
      </div>}
    </div>
    <footer>
    <p role="status">{error||notice||'Edición local · pulsa el texto de la vista previa para ir a su línea.'}</p>
    {result?.issues.slice(0,15).map(v=><button key={v.line+v.message} className="block text-left text-rose-300" onClick={()=>jumpTo(v.line)}>Línea {v.line}: {v.message}</button>)}
    </footer>
    <dialog ref={link} aria-label="Insertar enlace">
      <form onSubmit={e=>{
        e.preventDefault();
        const target=safeLink(url);
        if(!target)return;
        link.current?.close();
        add(`[${label}](${target.replaceAll('(','%28').replaceAll(')','%29')})`,true);
      }}>
        <h2>Insertar enlace</h2>
        <label>Texto visible<input required value={label} onChange={e=>setLabel(e.target.value)}/></label>
        <label>Destino<input required placeholder="https://ejemplo.com" value={url} onChange={e=>setUrl(e.target.value.trim())}/></label>
        <p>Usa https://, http://, mailto: o tel:.</p>
        <button type="button" onClick={()=>link.current?.close()}>Cancelar</button>
        <button disabled={!label.trim()||label.includes(']')||label.includes('\n')||!safeLink(url)}>Insertar</button>
      </form>
    </dialog>
    <dialog ref={guide} className="cv-guide" aria-label="Guía de CV Studio">
      <button onClick={()=>guide.current?.close()}>Cerrar ×</button>
      <h2>Guía de CV Studio</h2>
      <p>Escribe cada instrucción en su propia línea. El contenido se distribuye automáticamente en hojas A4.</p>
      {['# Nombre','### Cargo','@meta Especialidades','@contacto Ciudad | Correo','## Sección','### Puesto | Empresa | Fecha','- Viñeta','@skill Categoría :: Detalle','@foto1','@pagina','**Negrita**','[Portafolio](https://ejemplo.com)'].map(item=><code key={item}>{item}</code>)}
      <p>Selecciona palabras y pulsa + Enlace. Para incluir una foto, súbela y pulsa Insertar.</p>
      <p>Ctrl/⌘ K · Buscar<br/>Enter · Siguiente coincidencia<br/>Ctrl/⌘ S · Guardar borrador<br/>Esc · Cerrar</p>
      <button onClick={async()=>{
        try{await navigator.clipboard.writeText(p.source);tell('Código copiado');}
        catch{tell('No se pudo copiar el código');}
        guide.current?.close();
      }}>Copiar código</button>
    </dialog>
  </section>;
  return full&&!document.fullscreenElement?createPortal(content,document.body):content;
}
