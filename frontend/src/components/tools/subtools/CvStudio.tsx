import {useEffect,useRef,useState} from 'react';
import {CodeEditor,type CodeEditorJump} from '../../common/CodeEditor';
import {initial,parseProject,safeLink,templates,type Project} from '../../../services/cv';
import {isTex,renderProject as compose} from '../../../services/cvStudio';
import {Download,FolderOpen,Maximize2,BookOpen,Save,Search,ImagePlus,Link2,ArrowLeft,Copy,FilePlus,Files,Keyboard,X,Code2,Eye,Columns2} from 'lucide-react';
import {BrandLogo} from '../../logo/BrandLogo';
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
const field='min-w-0';
const syntax=[
  ['# Nombre','Nombre completo en la cabecera'],['### Cargo','Especialidad o puesto actual'],
  ['@meta Especialidades','Áreas de trabajo'],['@contacto Ciudad | Correo','Separa los datos con una barra vertical'],
  ['## Sección','Título de una sección'],['### Puesto | Empresa | Fecha','Experiencia laboral'],
  ['- Viñeta','Logro o responsabilidad'],['@skill Categoría :: Detalle','Habilidad y herramientas'],
  ['@foto1','Imagen subida al proyecto'],['@pagina','Salto de página'],['**Texto**','Negrita'],
  ['[Portafolio](https://ejemplo.com)','Enlace con texto personalizado'],
];
const texSyntax=[
  ['\\section*{Perfil}','Título de una sección'],['\\textbf{Texto}','Negrita'],['\\textit{Texto}','Cursiva'],
  ['\\hfill Fecha','Alinear la fecha a la derecha'],['\\href{https://ejemplo.com}{Web}','Enlace con texto personalizado'],
  ['\\includegraphics{foto.png}','Sube la imagen con el mismo nombre'],['\\newpage','Salto de página'],
];
export default function CvStudio({onBack}:{onBack?:()=>void}){
  const [p,set]=useState<Project>(initial);
  const [stored,markStored]=useState(()=>{try{return !!localStorage.getItem(key);}catch{return false;}});
  const [revision,remount]=useState(0);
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
  const [activePage,setPage]=useState(0);
  const projectInput=useRef<HTMLInputElement>(null);
  const [jump,go]=useState<CodeEditorJump|null>(null);
  const [busy,upload]=useState(false);
  const root=useRef<HTMLElement>(null);
  const preview=useRef<HTMLDivElement>(null);
  const t=templates[p.theme];
  const result=layout?.project===p?layout.result:undefined;
  const tex=isTex(p.source);
  useScrollLock(true);
  useEffect(()=>{
    function handle(e:KeyboardEvent){
      if(guide.current?.open||link.current?.open||!(e.ctrlKey||e.metaKey))return;
      if(e.key.toLowerCase()==='k'){e.preventDefault();search.current?.focus();}
      if(e.key.toLowerCase()==='s'){e.preventDefault();if(!conflict)save(p);}
    }
    document.addEventListener('keydown',handle,true);
    return ()=>document.removeEventListener('keydown',handle,true);
  },[p,conflict]);
  useEffect(()=>{
    const exit=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!guide.current?.open&&!link.current?.open)expand(false);};
    const sync=()=>expand(document.fullscreenElement===root.current);
    const changed=(e:StorageEvent)=>{if(e.key===key){markStored(!!e.newValue);warn(true);}};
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
        .catch(e=>{if(current){render(undefined);fail(e.message);}});
    },180);
    return ()=>{current=false;clearTimeout(timer);};
  },[p]);
  function save(project:Project){
    try{
      if(localStorage.getItem(key)&&!confirm('¿Reemplazar el borrador guardado en este navegador?'))return false;
      localStorage.setItem(key,JSON.stringify(project));markStored(true);tell('Borrador guardado en este navegador');return true;
    }
    catch{tell('Sin espacio local. Descarga el proyecto.');return false;}
  }
  function update(project:Project){
    set(project);
    tell('Sin guardar · solo en esta pestaña');
  }
  function erase(){
    if(!confirm('¿Borrar el borrador, las imágenes y la edición actual de este navegador?'))return;
    try{
      localStorage.removeItem(key);
      markStored(false);warn(false);set(initial);render(undefined);remount(n=>n+1);
      setLabel('');setUrl('');go(null);setPage(0);
      if(search.current)search.current.value='';
      tell('Borrador eliminado');
    }catch{tell('No se pudo borrar el borrador');}
  }
  function jumpTo(line:number){
    if(mode===2)view(0);
    go({line,nonce:Date.now()});
  }
  function add(text:string,inline=false){
    const cm=editor.current;
    if(!cm)return;
    const {from,to}=cm.state.selection.main;
    let end=cm.state.doc.lineAt(to).to;
    if(tex&&!inline){
      const begin=p.source.indexOf('\\begin{document}');
      const close=p.source.lastIndexOf('\\end{document}');
      if(begin>=0&&end<begin)end=begin+'\\begin{document}'.length;
      if(close>=0&&end>=close)end=close;
    }
    const start=inline?from:end;
    const insert=inline?text:(cm.state.doc.lineAt(end).length?'\n':'')+text+(tex?'\n':'');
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
        if(/[{}\\%]/.test(file.name))throw Error('Renombra la imagen sin llaves, barras ni signos de porcentaje.');
        update({...p,images,files:{...p.files,[`foto${n}`]:file.name}});
        tell(`Imagen disponible: ${file.name}`);
      }else{
        if(file.size>3000000)throw Error('El proyecto supera 3 MB.');
        const data=await file.text();
        const loaded=/\.tex$/i.test(file.name)?{...p,source:data.replaceAll('\r','')}:parseProject(data);
        if(loaded.source.length>60000)throw Error('Máximo 60 000 caracteres.');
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
    return <label className={`${btn.secondary} relative`}>{image?<ImagePlus size={14}/>:<FolderOpen size={14}/>}{image?'Subir imagen':'Abrir proyecto'}
      <input ref={image?undefined:projectInput} type="file" disabled={busy} aria-label={image?'Subir imagen':'Abrir proyecto'} accept={image?'image/png,image/jpeg,image/webp':'.json,.tex'}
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
  function reset(example:boolean){
    if(confirm(example?'¿Reemplazar el borrador por el ejemplo?':'¿Vaciar el proyecto?'))update(example?initial:{...initial,source:''});
  }
  function exportProject(){
    downloadService.downloadBlob(new Blob([JSON.stringify(p)],{type:'application/json'}),'curriculum.cv.json');
  }
  function goPage(index:number){
    preview.current?.children[index]?.scrollIntoView({block:'start',behavior:'smooth'});
  }
  const content=<section ref={root} className={`vx-cv ${full?'cv-full':''}`}>
    <div className="cv-row cv-actions">
      {onBack&&<button aria-label="Regresar" title="Regresar" onClick={onBack}><ArrowLeft size={17}/></button>}
      <strong>CV Studio</strong>
      <button aria-label="Guía y atajos" onClick={()=>guide.current?.showModal()}><BookOpen size={15}/>Guía</button>
      {tex?<span className="cv-badge" title="Los colores y la tipografía se definen en tu código">LaTeX · Estilo del código</span>:
      <select className={field} aria-label="Plantilla" value={p.theme} onChange={e=>update({...p,theme:+e.target.value})}>
        {templates.map((v,i)=><option key={v.name} value={i}>{v.name}</option>)}
      </select>}
      <button className={btn.ghost} onClick={fullscreen}><Maximize2 size={14}/>{full?'Salir de pantalla completa':'Pantalla completa'}</button>
      <button className={btn.ghost} onClick={()=>window.open('/tools/cv-studio?workspace=full','_blank','noopener,noreferrer')}>Nueva pestaña ↗</button>
      <button className={btn.ghost} onClick={()=>reset(true)}>Ejemplo</button>
      <button className={btn.ghost} onClick={()=>reset(false)}>Nuevo</button>
      <div className="grow"/>
      {picker(false)}
      <button disabled={conflict} onClick={()=>save(p)}><Save size={14}/>Guardar proyecto</button>
      <button className="cv-pdf" disabled={!result||(!tex&&!!result.issues.length)||!p.source.trim()} onClick={async()=>{
        if(!result)return;
        if(result.issues.length&&!confirm('Hay avisos de LaTeX. ¿Descargar el PDF tal como aparece en la vista previa?'))return;
        try{downloadService.downloadBlob(await result.save(),'curriculum.pdf');}
        catch{tell('No se pudo crear el PDF. Revisa los recursos y caracteres.');}
      }}><Download size={15}/>Descargar PDF</button>
    </div>
    <nav className="cv-row cv-modes" aria-label="Vista del CV">
      <div className="cv-tabs">
        {[Columns2,Code2,Eye].map((Icon,i)=><button key={i} aria-pressed={mode===i} onClick={()=>view(i)}><Icon size={14}/>{['Ambos','Editor','Vista previa'][i]}</button>)}
      </div>
      <span className="cv-format">A4 · Paginación automática</span>
      <div className="grow"/>
      <div className="cv-search">
        <button onClick={find} aria-label="Buscar siguiente"><Search size={15}/></button>
        <input ref={search} type="search" placeholder="Buscar en el CV..." aria-label="Buscar en el CV" onKeyDown={e=>{if(e.key==='Enter')find();}}/>
        <kbd>Ctrl K</kbd>
      </div>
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
            {lines.map((s,i)=>/^\s*(#|---|@pagina|\\section|\\newpage)/.test(s)?<option key={i} value={i+1}>{i+1} · {s}</option>:null)}
          </select>
          <button className={btn.ghost} onClick={()=>add(tex?'\\section*{Nueva sección}\nDescripción':'## Nueva sección\nDescripción')}>+ Sección</button>
          <button onClick={()=>{
            const selection=editor.current?.state.selection.main;
            setLabel(selection?p.source.slice(selection.from,selection.to):'');
            setUrl('');link.current?.showModal();
          }}><Link2 size={13}/> Enlace</button>
          <button onClick={()=>add(tex?'\\textbf{Cargo} \\hfill Fecha \\\\\n\\textit{Empresa}':'### Cargo | Empresa | Fecha\n- Logro')}>+ Experiencia</button>
          <button onClick={()=>add(tex?'\\begin{itemize}\n\\item Logro\n\\end{itemize}':'- Nueva viñeta')}>+ Viñeta</button>
          <button onClick={()=>add(tex?'\\textbf{Categoría:} Detalle':'@skill Categoría :: Detalle')}>+ Skill</button>
          <button onClick={()=>add(tex?'\\newpage\n\\section*{Nueva página}':'@pagina\n## Nueva página')}>+ Página</button>
          {picker(true)}
        </div>
        <div className="cv-row cv-hints">{(tex?['\\section*{Título}','\\textbf{Texto}','\\href{URL}{Texto}','\\includegraphics{foto.png}','\\newpage']:['# Nombre','### Cargo','## Sección','- Viñeta','@meta','@contacto','@skill','@pagina']).map(h=><code key={h}>{h}</code>)}</div>
        {!!Object.keys(p.images).length&&<div className="cv-row">{Object.entries(p.images).map(([id,url])=><div key={id} className="flex items-center gap-2">
          <img src={url} alt={id} className="h-10 w-10 rounded object-contain"/>
          <button className={btn.secondary} onClick={()=>add(tex?`\\includegraphics[width=2.1cm]{${p.files?.[id]??id}}`:'@'+id)}>Insertar {tex?p.files?.[id]??id:'@'+id}</button>
          <button className={btn.ghost} onClick={()=>{
            if(!confirm('¿Quitar la imagen y sus referencias?'))return;
            const images={...p.images};delete images[id];
            const files={...p.files};delete files[id];
            update({...p,images,files,source:tex?p.source:lines.filter(s=>s.trim()!=='@'+id).join('\n')});
          }}>Quitar</button>
        </div>)}</div>}
        <div className={`min-h-0 flex-1 ${busy?'pointer-events-none':''}`}>
          <CodeEditor key={revision} language="cv" editorRef={editor} onCursor={position} ariaLabel="Código del CV" value={p.source} onChange={source=>update({...p,source})} jump={jump}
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
          <strong className="cv-live">Vista previa en vivo</strong><span className="cv-badge">A4 · PDF</span>
          <div className="grow"/>
          <select aria-label="Ir a página" value="" onChange={e=>goPage(+e.target.value)}>
            <option disabled value="">{layout?.result.pages.length??0} pág.</option>
            {layout?.result.pages.map((_,i)=><option key={i} value={i}>Página {i+1}</option>)}
          </select>
          <div className="cv-pills">{layout?.result.pages.map((_,i)=><button key={i} aria-label={`Ver página ${i+1}`} aria-pressed={activePage===i} onClick={()=>goPage(i)}>{i+1}</button>)}</div>
          <button aria-label="Alejar" onClick={()=>scale(Math.max(50,zoom-10))}>−</button>
          <button onClick={()=>scale(100)}>{zoom}%</button>
          <button aria-label="Acercar" onClick={()=>scale(Math.min(250,zoom+10))}>+</button>
          <button onClick={()=>scale(100)}>Ajustar</button>
        </div>
        <div ref={preview} className="cv-canvas" onScroll={e=>{
          const canvas=e.currentTarget;
          const mid=canvas.getBoundingClientRect().top+canvas.clientHeight/2;
          const index=Array.from(canvas.children).findIndex(child=>child.getBoundingClientRect().bottom>=mid);
          setPage(Math.max(0,index));
        }}>
        {error&&<p role="alert">{error}</p>}
        {layout?.result.pages.map((page,i)=><div key={i} className="mx-auto mb-4" style={{width:`${zoom}%`,maxWidth:7.94*zoom}}>
          <svg viewBox="0 0 595.28 841.89" className="block w-full bg-white shadow-lg" aria-label={`Página ${i+1}`} fontFamily={layout.result.serif?'Times New Roman, serif':'Arial, sans-serif'}>
            <rect width={layout.result.band} height="842" fill={t.color}/>
            {page.map((b,j)=>b.image?<image key={j} href={layout.project.images[b.image]} x={b.x} y={b.y} width={b.width} height={b.height}/>:
              b.rule?<rect key={j} x={b.x} y={b.y} width={b.width} height={b.height} fill={b.color}/>:
              b.icon?<a key={j} href={b.href} target="_blank" rel="noopener noreferrer">
                <path d={b.icon} stroke={b.color} strokeWidth={1.35} fill="none" transform={`translate(${b.x} ${b.y-b.height*.8}) scale(${b.height/16})`}/>
              </a>:b.href?<a key={j} href={b.href} target="_blank" rel="noopener noreferrer">
                <text x={b.x} y={b.y} fill={b.color} fontStyle={b.italic?'italic':'normal'} fontSize={b.height} fontWeight={b.bold?700:400} textDecoration="underline" textLength={b.width} lengthAdjust="spacingAndGlyphs">{b.text}</text>
              </a>:<text key={j} x={b.x} y={b.y} fill={b.color} fontStyle={b.italic?'italic':'normal'} fontSize={b.height} fontWeight={b.bold?700:400} textLength={b.width} lengthAdjust="spacingAndGlyphs"
                className="cursor-pointer" onClick={()=>jumpTo(b.line)}>{b.text}</text>)}
          </svg>
        </div>)}
        </div>
      </div>}
    </div>
    <footer>
    {stored&&<button onClick={()=>{if(p===initial||confirm('¿Sustituir la edición actual?')){set(read());warn(false);tell('Borrador recuperado');}}}>Recuperar borrador</button>}
    {(stored||p!==initial)&&<button disabled={busy} onClick={erase}>Borrar borrador</button>}
    <p role="status">{conflict?'Guardado en pausa':error||notice||'Edición local · guardado manual'}</p>
    <button className="cv-export" onClick={exportProject}><Download size={14}/>Exportar .json</button>
    {result?.issues.slice(0,15).map(v=><button key={v.line+v.message} className="block text-left text-rose-300" onClick={()=>jumpTo(v.line)}>Línea {v.line}: {v.message}</button>)}
    </footer>
    <dialog ref={link} aria-label="Insertar enlace">
      <form onSubmit={e=>{
        e.preventDefault();
        const target=safeLink(url);
        if(!target)return;
        link.current?.close();
        add(tex?`\\href{${target.replaceAll('%','\\%')}}{${label}}`:`[${label}](${target.replaceAll('(','%28').replaceAll(')','%29')})`,true);
      }}>
        <h2>Insertar enlace</h2>
        <label>Texto visible<input required value={label} onChange={e=>setLabel(e.target.value)}/></label>
        <label>Destino<input required placeholder="https://ejemplo.com" value={url} onChange={e=>setUrl(e.target.value.trim())}/></label>
        <p>Usa https://, http://, mailto: o tel:.</p>
        <button type="button" onClick={()=>link.current?.close()}>Cancelar</button>
        <button disabled={!label.trim()||label.includes(']')||label.includes('\n')||!safeLink(url)}>Insertar</button>
      </form>
    </dialog>
    <dialog ref={guide} className="cv-guide" aria-label="Guía de CV Studio" onClick={e=>{
      if(e.target===e.currentTarget&&e.clientX>=e.currentTarget.getBoundingClientRect().right)guide.current?.close();
    }}>
      <div className="cv-guide-head">
        <BrandLogo size="md"/><span className="cv-badge">CV Studio</span>
        <button aria-label="Cerrar guía" onClick={()=>guide.current?.close()}><X size={18}/></button>
      </div>
      <div className="cv-guide-body">
        <h2><FolderOpen size={16}/>Proyecto</h2>
        <div className="cv-project-grid" onClick={e=>{if((e.target as Element).closest('button'))guide.current?.close();}}>
          <button onClick={()=>reset(false)}><FilePlus/>Nuevo CV</button>
          <button onClick={()=>reset(true)}><Files/>Cargar ejemplo</button>
          <button disabled={conflict} onClick={()=>save(p)}><Save/>Guardar borrador</button>
          <button disabled={busy} onClick={()=>projectInput.current?.click()}><FolderOpen/>Abrir .tex o .json</button>
          <button onClick={exportProject}><Download/>Exportar .json</button>
          <button onClick={async()=>{
            try{await navigator.clipboard.writeText(p.source);tell('Código copiado');}
            catch{tell('No se pudo copiar el código');}
          }}><Copy/>Copiar código</button>
          <button onClick={()=>{guide.current?.close();void fullscreen();}}><Maximize2/>{full?'Salir':'Pantalla completa'}</button>
          <button onClick={()=>window.open('/tools/cv-studio?workspace=full','_blank','noopener,noreferrer')}><Files/>Nueva pestaña</button>
        </div>
        <h2><BookOpen size={16}/>Guía de sintaxis</h2>
        <div className="cv-note">
          <strong>¿Vienes de Overleaf?</strong>
          <p>Pega el documento completo o abre tu archivo .tex. Para las fotos, usa el nombre que figura en el código. La vista local admite comandos habituales de CV; algunos paquetes y macros pueden variar.</p>
        </div>
        {[tex,!tex].map(latex=><details key={String(latex)} open={latex===tex}>
          <summary>{latex?'LaTeX':'Velyxora'} {latex===tex&&<span className="cv-badge">Actual</span>}</summary>
          <dl>{(latex?texSyntax:syntax).map(([sample,detail])=><div key={sample}>
            <dt><code>{sample}</code></dt><dd>{detail}</dd>
          </div>)}</dl>
        </details>)}
        <h2><Keyboard size={16}/>Atajos de teclado</h2>
        {[['Ctrl/⌘ + S','Guardar borrador'],['Ctrl/⌘ + K','Buscar en el CV'],['Enter','Siguiente coincidencia'],['Tab','Indentar código'],['Esc','Cerrar la guía']].map(([key,action])=>
          <div className="cv-shortcut" key={key}><span>{action}</span><kbd>{key}</kbd></div>)}
        <div className="cv-note"><strong>Vista previa A4</strong><p>El texto se distribuye en hojas automáticamente. Pulsa un párrafo para localizarlo en el editor. Selecciona palabras y pulsa Enlace para vincularlas en el PDF.</p></div>
      </div>
    </dialog>
  </section>;
  return content;
}
