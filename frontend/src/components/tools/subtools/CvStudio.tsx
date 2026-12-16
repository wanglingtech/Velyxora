import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {CodeEditor,type CodeEditorJump} from '../../common/CodeEditor';
import {compose,initial,parseProject,templates,type Project} from '../../../services/cv';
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
export default function CvStudio({standalone=false}:{standalone?:boolean}){
  const [p,set]=useState<Project>(read);
  const [layout,render]=useState<{project:Project;result:Result}>();
  const [error,fail]=useState('');
  const [notice,tell]=useState('');
  const [full,expand]=useState(false);
  const [conflict,warn]=useState(false);
  const [mode,view]=useState(0);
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
    const exit=(e:KeyboardEvent)=>{if(e.key==='Escape')expand(false);};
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
  function add(text:string){
    const source=p.source.trimEnd();
    const line=source?source.split('\n').length+2:1;
    update({...p,source:(source?source+'\n\n':'')+text});
    jumpTo(line);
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
  const content=<section ref={root} className={`min-w-0 space-y-2 text-sm text-slate-200 ${large?'fixed inset-0 z-[150] h-dvh overflow-auto bg-[#090e19] p-3':''}`}>
    <div className="flex flex-wrap items-center gap-2">
      <strong className="mr-1 text-indigo-300">CV Studio</strong>
      <select className={field} aria-label="Plantilla" value={p.theme} onChange={e=>update({...p,theme:+e.target.value})}>
        {templates.map((v,i)=><option key={v.name} value={i}>{v.name}</option>)}
      </select>
      <button className={btn.ghost} onClick={fullscreen}>{full?'Salir de pantalla completa':'Pantalla completa'}</button>
      {standalone?<a className={btn.ghost} href="/tools/cv-studio">Volver a VELYXORA</a>:
        <button className={btn.ghost} disabled={conflict} onClick={()=>{if(save(p))window.open('/tools/cv-studio?workspace=full','_blank','noopener,noreferrer');}}>Abrir en pestaña ↗</button>}
      <button className={btn.ghost} onClick={()=>{if(confirm('¿Reemplazar el borrador por el ejemplo?'))update(initial);}}>Ejemplo</button>
      <button className={btn.ghost} onClick={()=>{if(confirm('¿Vaciar el proyecto?'))update({...initial,source:''});}}>Nuevo</button>
      {picker(false)}
      <button className={btn.secondary} onClick={()=>downloadService.downloadBlob(new Blob([JSON.stringify(p)],{type:'application/json'}),'curriculum.cv.json')}>Guardar proyecto</button>
      <button className={btn.primary} disabled={!result||!!result.issues.length||!p.source.trim()} onClick={async()=>{
        if(result)downloadService.downloadBlob(await result.save(),'curriculum.pdf');
      }}>Descargar PDF</button>
    </div>
    {conflict&&<div className="bg-amber-900/30 p-2">Otra pestaña modificó el borrador. Guardado en pausa.
      <button className={btn.secondary} onClick={()=>{set(read());warn(false);}}>Cargar cambios</button>
      <button className={btn.ghost} onClick={()=>{if(confirm('¿Sobrescribir el otro borrador?')&&save(p))warn(false);}}>Conservar este</button>
    </div>}
    <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-950 p-1">
      {['Dividir','Código','Vista previa'].map((name,i)=><button key={name} aria-pressed={mode===i} className={mode===i?btn.secondary:btn.ghost} onClick={()=>view(i)}>{name}</button>)}
      <span className="ml-auto">{layout?.result.pages.length??0} pág.</span>
      <button className={btn.ghost} aria-label="Alejar" onClick={()=>scale(Math.max(50,zoom-10))}>−</button>
      <button className={btn.ghost} onClick={()=>scale(100)}>{zoom} %</button>
      <button className={btn.ghost} aria-label="Acercar" onClick={()=>scale(Math.min(200,zoom+10))}>+</button>
    </div>
    <div className={`grid min-w-0 gap-2 ${mode===0?'lg:grid-cols-[minmax(0,43%)_minmax(0,1fr)]':''}`}>
      {mode!==2&&<fieldset disabled={busy} className="min-w-0 space-y-2 rounded-xl border border-white/10 bg-slate-950 p-2">
        <div className="flex flex-wrap gap-1">
          <select className={`${field} max-w-full`} aria-label="Ir a sección" value="" onChange={e=>jumpTo(+e.target.value)}>
            <option disabled value="">Ir a sección</option>
            {lines.map((s,i)=>s.startsWith('#')||s==='---'?<option key={i} value={i+1}>{i+1} · {s}</option>:null)}
          </select>
          <button className={btn.ghost} onClick={()=>add('## Nueva sección\nDescripción')}>+ Sección</button>
          <button className={btn.ghost} onClick={()=>add('---\n## Nueva página')}>+ Página</button>
          {picker(true)}
        </div>
        {Object.entries(p.images).map(([id,url])=><div key={id} className="flex flex-wrap items-center gap-2">
          <img src={url} alt={id} className="h-10 w-10 rounded object-contain"/>
          <button className={btn.secondary} onClick={()=>add('@'+id)}>Insertar @{id}</button>
          <button className={btn.ghost} onClick={()=>{
            if(!confirm('¿Quitar la imagen y sus referencias?'))return;
            const images={...p.images};delete images[id];
            update({...p,images,source:lines.filter(s=>s.trim()!=='@'+id).join('\n')});
          }}>Quitar</button>
        </div>)}
        <p className="text-xs text-slate-400"># Nombre · ## Sección · ### Cargo · - Viñeta · --- Salto de página · @foto1 Imagen. Escribe cada instrucción en su propia línea.</p>
        <div className={`${large?'h-[60dvh]':'h-[48dvh]'} ${busy?'pointer-events-none':''}`}>
          <CodeEditor ariaLabel="Código del CV" value={p.source} onChange={source=>update({...p,source})} jump={jump}
            issues={result?.issues.slice(0,30).map(v=>({...v,severity:'error' as const}))}/>
        </div>
      </fieldset>}
      {mode!==1&&<div ref={preview} className={`min-w-0 overflow-auto rounded-xl bg-slate-800 p-2 ${large?'h-[78dvh]':'h-[68dvh]'}`}>
        {layout?.result.pages.map((page,i)=><div key={i} className="mx-auto mb-4" style={{width:`${zoom}%`,maxWidth:8*zoom}}>
          <button className={btn.ghost} onClick={()=>jumpTo(page[0]?.line??lines.length)}>Página {i+1} · editar</button>
          <svg viewBox="0 0 595 842" className="block w-full bg-white shadow-lg" aria-label={`Página ${i+1}`} fontFamily={t.serif?'Times New Roman, serif':'Arial, sans-serif'}>
            <rect width={t.band} height="842" fill={t.color}/>
            {page.map((b,j)=>b.image?<image key={j} href={layout.project.images[b.image]} x={b.x} y={b.y} width={b.width} height={b.height}/>:
              <text key={j} x={b.x} y={b.y} fill={b.color} fontSize={b.height} fontWeight={b.bold?700:400} textLength={b.width} lengthAdjust="spacingAndGlyphs"
                className="cursor-pointer" onClick={()=>jumpTo(b.line)}>{b.text}</text>)}
          </svg>
        </div>)}
      </div>}
    </div>
    <p role="status" className="text-xs text-slate-300">{error||notice||'Edición local · pulsa el texto de la vista previa para ir a su línea.'}</p>
    {result?.issues.slice(0,15).map(v=><button key={v.line+v.message} className="block text-left text-rose-300" onClick={()=>jumpTo(v.line)}>Línea {v.line}: {v.message}</button>)}
  </section>;
  return full&&!document.fullscreenElement?createPortal(content,document.body):content;
}
