import React, {useEffect,useMemo,useRef,useState} from 'react';
import {CodeEditor,type CodeEditorJump} from '../../common/CodeEditor';
import {families,models,parseUml,itemLine,linkLine,type Item,type Link} from '../../../services/uml';
import {formats,diagramImage,type ImageFormat} from '../../../services/sqlImage';
import {downloadService} from '../../../services/downloadService';
import {workspaceButton as btn} from '../workspace/workspaceStyles';
import {useScrollLock} from '../../../hooks/useModalBehavior';
import {UmlCanvas} from './UmlCanvas';

const field='min-w-0 max-w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-2 text-sm text-white';
const key=(i:number)=>`velyxora.uml.v1.${i}`;
function read(i:number) {
  try { return localStorage.getItem(key(i))??models[i].sample; }
  catch { return models[i].sample; }
}
function start() {
  const i=Number(new URLSearchParams(location.search).get('type'));
  return Number.isInteger(i)&&models[i]?i:0;
}
const tabs=['Diseñar','Código','Solo lienzo'];
const fixed=['inicio','fin','barra'];
const simple=['actor','caso','puerto','decisión','estructura','sistema','participante',...fixed];

export default function UmlStudio({standalone=false}:{standalone?:boolean}) {
  const [index,setIndex]=useState(start);
  const [source,setSource]=useState(()=>read(index));
  const [selected,setSelected]=useState(-1);
  const [tab,setTab]=useState(0);
  const [zoom,setZoom]=useState(1);
  const [format,setFormat]=useState<ImageFormat>('svg');
  const [full,setFull]=useState(false);
  const [status,setStatus]=useState('');
  const [jump,setJump]=useState<CodeEditorJump|null>(null);
  const [conflict,setConflict]=useState(false);
  const canvas=useRef<SVGSVGElement>(null);
  const area=useRef<HTMLDivElement>(null);
  const root=useRef<HTMLElement>(null);
  const history=useRef<{past:string[];future:string[]}>({past:[],future:[]});
  const spec=models[index];
  const {items,links,issues,rows}=useMemo(()=>parseUml(index,source),[index,source]);
  const node=items.find(n=>n.row===selected);
  const edge=links.find(e=>e.row===selected);
  const large=full||standalone;
  useScrollLock(full);
  useEffect(()=>{
    const changed=(e:StorageEvent)=>{
      if(e.key===key(index)&&e.newValue!==source) setConflict(true);
    };
    window.addEventListener('storage',changed);
    return ()=>window.removeEventListener('storage',changed);
  },[index,source]);
  useEffect(()=>{
    const el=root.current;
    const sync=()=>setFull(document.fullscreenElement===el);
    const exit=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!document.fullscreenElement)setFull(false);};
    document.addEventListener('fullscreenchange',sync);
    document.addEventListener('keydown',exit);
    return ()=>{
      document.removeEventListener('fullscreenchange',sync);
      document.removeEventListener('keydown',exit);
    };
  },[]);
  useEffect(()=>{
    const el=root.current;
    if(!full||!el?.showPopover||document.fullscreenElement) return;
    el.popover='manual';
    el.showPopover();
    return ()=>{el.hidePopover();el.removeAttribute('popover');};
  },[full]);
  async function expand(){
    if(document.fullscreenElement) return document.exitFullscreen();
    if(full) return setFull(false);
    try {await root.current!.requestFullscreen();}
    catch {setFull(true);}
  }
  function persist(i:number,text:string){
    try {
      localStorage.setItem(key(i),text);
      setStatus('Guardado en este navegador');
      return true;
    } catch {
      setStatus('No se pudo guardar. Descarga la fuente antes de salir.');
      return false;
    }
  }
  function change(text:string,record=true){
    if(record){
      history.current.past=[...history.current.past.slice(-39),source];
      history.current.future=[];
    }
    setSource(text);
    if(!conflict) persist(index,text);
  }
  function undo(back:boolean){
    const {past,future}=history.current;
    const next=(back?past:future).pop();
    if(next===undefined)return;
    (back?future:past).push(source);
    change(next,false);
    setSelected(-1);
  }
  function load(i:number,text=read(i)){
    if(conflict&&!confirm('¿Descartar los cambios de esta pestaña?'))return;
    setConflict(false);
    setIndex(i);setSource(text);setSelected(-1);setStatus('');setZoom(1);setJump(null);
    history.current={past:[],future:[]};
    area.current?.scrollTo(0,0);
  }
  function replace(row:number,line:string){
    change(rows.map((v,i)=>i===row?line:v).join('\n'));
  }
  function update(n:Item){replace(n.row,itemLine(n));}
  function connect(e:Link){replace(e.row,linkLine(e));}
  function append(line:string){
    const text=source.trimEnd();
    const next=text?`${text}\n${line}`:line;
    change(next);
    setSelected(next.split('\n').length-1);
  }
  function add(kind:string){
    let number=1;
    while(items.some(n=>n.id===`n${number}`))number++;
    const x0=(area.current?.scrollLeft??0)/zoom;
    const y0=(area.current?.scrollTop??0)/zoom;
    let x=Math.round(x0)+35,y=Math.round(y0)+40;
    const signal=kind==='señal';
    if(index===10)y=40;
    for(let i=0;i<500&&items.some(n=>Math.abs(n.x-x)<210&&Math.abs(n.y-y)<105);i++){
      if(signal)y+=210;
      else if(index===10)x+=260;
      else if(x<x0+490)x+=245;
      else {x=Math.round(x0)+35;y+=145;}
    }
    if(x>5000||y>5000)return setStatus('No hay espacio en esta zona del lienzo.');
    append(itemLine({id:`n${number}`,kind,x,y,label:fixed.includes(kind)?'':`${kind} ${number}`,fields:signal?['0:Inactivo','10:Activo']:[],row:0}));
    requestAnimationFrame(()=>area.current?.scrollTo(Math.max(0,x*zoom-100),Math.max(0,y*zoom-100)));
  }
  function remove(){
    const attached=links.filter(e=>e.from===node?.id||e.to===node?.id);
    if(attached.length&&!confirm(`Se quitarán también ${attached.length} relaciones. ¿Continuar?`))return;
    change(rows.filter((_,i)=>i!==selected&&!attached.some(e=>e.row===i)).join('\n'));
    setSelected(-1);
  }
  async function open(file:File){
    try {
      if(file.size>400000)throw Error('Archivo demasiado grande.');
      const text=await file.text();
      const header=/^# VELYXORA UML 1 (\d+)\r?\n/.exec(text);
      const i=header?Number(header[1]):index;
      const body=text.slice(header?.[0].length??0);
      if(!models[i]||body.length>100000)throw Error('Tipo o tamaño no admitido.');
      if(conflict||!confirm(`¿Sustituir el borrador de ${models[i].name}?`))return;
      load(i,body);persist(i,body);setTab(1);
    }catch(e){setStatus(e instanceof Error?e.message:'Error al abrir la fuente.');}
  }
  async function image(){
    if(!canvas.current)return;
    try {
      const svg=canvas.current.cloneNode(true) as SVGSVGElement;
      svg.removeAttribute('style');
      svg.querySelectorAll('[data-selection]').forEach(el=>el.remove());
      const blob=await diagramImage(new XMLSerializer().serializeToString(svg),svg.viewBox.baseVal,format);
      downloadService.downloadBlob(blob,`uml-${index+1}.${format}`);
    }catch(e){setStatus(e instanceof Error?e.message:'No se pudo exportar.');}
  }
  function newTab(){
    if(!conflict&&persist(index,source))window.open(`/tools/uml-studio?workspace=full&type=${index}`,'_blank','noopener,noreferrer');
  }
  const options=items.map(n=><option key={n.id} value={n.id}>{n.id} · {n.label}</option>);
  const {past,future}=history.current;
  return <section ref={root} className={`min-w-0 space-y-3 text-sm text-slate-200 ${large?'fixed inset-0 z-[110] m-0 h-dvh w-full overflow-auto bg-[#090e19] p-3':''}`}>
    <div className="flex flex-wrap items-center gap-2">
      <select className={`${field} font-semibold`} aria-label="Tipo de diagrama UML" value={index} onChange={e=>load(+e.target.value)}>
        {families.map((name,f)=><optgroup key={name} label={name}>{models.map((m,i)=>Math.floor(i/7)===f?<option key={m.name} value={i}>{m.name}</option>:null)}</optgroup>)}
      </select>
      <button className={btn.secondary} onClick={expand}>{full?'Salir de pantalla completa':'Pantalla completa'}</button>
      {standalone?<a href="/tools/uml-studio" className={btn.ghost}>Volver a VELYXORA</a>:<button className={btn.ghost} disabled={conflict} onClick={newTab}>Abrir en pestaña ↗</button>}
      <button className={btn.ghost} onClick={()=>{if(confirm('¿Vaciar el diagrama actual?')){change('');setSelected(-1);}}}>Nuevo</button>
      <button className={btn.ghost} onClick={()=>{if(!source||confirm('¿Reemplazar con el ejemplo?')){change(spec.sample);setSelected(-1);}}}>Ejemplo</button>
      <label className={`${btn.ghost} relative`}>Importar<input type="file" aria-label="Importar UML" className="absolute inset-0 w-full opacity-0" accept=".uml,.txt" onChange={e=>{
        const f=e.target.files?.[0];e.target.value='';if(f)void open(f);
      }}/></label>
      <button className={btn.secondary} onClick={()=>downloadService.downloadBlob(new Blob([`# VELYXORA UML 1 ${index}\n`,source],{type:'text/plain'}),`modelo-${index+1}.uml`)}>Guardar fuente</button>
      <div className="flex gap-1">
        <select className={field} aria-label="Formato de imagen" value={format} onChange={e=>setFormat(e.target.value as ImageFormat)}>
          {Object.keys(formats).map(f=><option key={f} value={f}>{f.toUpperCase()}</option>)}
        </select>
        <button className={btn.primary} disabled={!items.length||issues.length>0} onClick={image}>Exportar imagen</button>
      </div>
    </div>
    {conflict&&<div className="rounded-lg bg-amber-900/40 p-2">Otra pestaña cambió este borrador. Guardado en pausa.
      <button className={btn.ghost} onClick={()=>load(index)}>Recargar</button>
      <button className={btn.ghost} onClick={()=>{if(confirm('¿Sobrescribir la otra versión?')&&persist(index,source))setConflict(false);}}>Conservar esta versión</button>
    </div>}
    <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-slate-950 p-1">
      {tabs.map((t,i)=><button key={t} aria-pressed={tab===i} className={tab===i?btn.secondary:btn.ghost} onClick={()=>setTab(i)}>{t}</button>)}
      <button className={btn.ghost} disabled={!past.length} onClick={()=>undo(true)}>Deshacer</button>
      <button className={btn.ghost} disabled={!future.length} onClick={()=>undo(false)}>Rehacer</button>
      <div className="ml-auto flex items-center">
        <button className={btn.ghost} aria-label="Alejar" onClick={()=>setZoom(Math.max(.1,zoom-.1))}>−</button>
        <button className={btn.ghost} onClick={()=>setZoom(1)}>{Math.round(zoom*100)} %</button>
        <button className={btn.ghost} aria-label="Acercar" onClick={()=>setZoom(Math.min(3,zoom+.1))}>+</button>
        <button className={btn.ghost} onClick={()=>{
          const a=area.current,v=canvas.current?.viewBox.baseVal;
          if(a&&v)setZoom(Math.min(a.clientWidth/v.width,a.clientHeight/v.height,2));
        }}>Ajustar</button>
      </div>
    </div>
    <div className={`grid min-w-0 gap-2 ${tab===2?'':'lg:grid-cols-[minmax(260px,30%)_minmax(0,1fr)]'}`}>
      {tab!==2&&<aside className="min-w-0 space-y-3 overflow-auto rounded-xl border border-white/10 bg-slate-950 p-3 lg:max-h-[72dvh]">
        {tab===0?<div className="space-y-3">
          <strong>Añadir elemento</strong>
          <div className="flex flex-wrap gap-1">{spec.shapes.map(k=><button className={btn.secondary} key={k} onClick={()=>add(k)}>+ {k}</button>)}</div>
          {index!==13&&<button className={btn.primary} disabled={!items.length} onClick={()=>append(`${items[0].id} ${spec.links[0]} ${(items[1]??items[0]).id} | `)}>+ {index===10||index===11?'Mensaje':'Relación'}</button>}
          <select aria-label="Editar elemento o enlace" className={`${field} w-full`} value={selected} onChange={e=>setSelected(+e.target.value)}>
            <option value={-1}>Selecciona para editar</option>
            {items.map(n=><option key={n.id} value={n.row}>{n.id} · {n.label||n.kind}</option>)}
            {links.map((e,i)=><option key={e.row} value={e.row}>{i+1}. {e.from} → {e.to} {e.label}</option>)}
          </select>
          {node&&<div className="grid min-w-0 gap-2">
            <strong className="text-indigo-300">{node.kind} · {node.id}</strong>
            {!fixed.includes(node.kind)&&<label>Nombre<input className={`${field} block w-full`} maxLength={100} value={node.label} onChange={e=>update({...node,label:e.target.value.replaceAll('|','')})}/></label>}
            {!simple.includes(node.kind)&&<label>{index===13?'Tiempo en ms:estado · uno por línea':'Detalles · uno por línea'}
              <textarea key={node.row} defaultValue={node.fields.join('\n')} className={`${field} block w-full`} rows={4} onBlur={e=>{
                const fields=e.currentTarget.value.split('\n').map(f=>f.trim().replaceAll('|','')).filter(Boolean);
                if(fields.join('|')!==node.fields.join('|'))update({...node,fields});
              }}/>
              <span className="text-xs text-slate-400">Se aplica al salir del campo.</span>
            </label>}
            <div className="grid grid-cols-2 gap-2">{(['x','y'] as const).map(axis=><label key={axis}>{axis.toUpperCase()}
              <input className={`${field} w-full`} type="number" min={0} max={5000} disabled={index===10&&axis==='y'} value={node[axis]} onChange={e=>update({...node,[axis]:Math.max(0,Math.min(5000,Math.round(+e.target.value)))})}/>
            </label>)}</div>
          </div>}
          {edge&&<div className="grid gap-2">
            <strong>Conexión</strong>
            {(['from','to'] as const).map(k=><label key={k}>{k==='from'?'Origen':'Destino'}<select className={`${field} block w-full`} value={edge[k]} onChange={e=>connect({...edge,[k]:e.target.value})}>{options}</select></label>)}
            <select aria-label="Tipo de relación" className={field} value={edge.kind} onChange={e=>connect({...edge,kind:e.target.value})}>{spec.links.map(k=><option key={k}>{k}</option>)}</select>
            <label>Etiqueta<input className={`${field} block w-full`} maxLength={100} value={edge.label} onChange={e=>connect({...edge,label:e.target.value.replaceAll('|','')})}/></label>
          </div>}
          {(node||edge)&&<button className={btn.ghost} onClick={remove}>Eliminar selección</button>}
          <p className="text-xs leading-relaxed text-slate-400">{index===13?'Las señales comparten la escala en ms. Añade pares como 0:Listo y 25:Ocupado.':index===10?'Arrastra los participantes horizontalmente. El orden de las líneas de mensaje define la cronología.':'Arrastra un elemento o ajusta sus coordenadas. Para editar una conexión, selecciónala en la lista.'}</p>
        </div>:<>
          <p className="text-xs leading-relaxed text-slate-400">Fuente VELYXORA · tipo id X Y | nombre | detalle{index!==13?' · origen relación destino | texto':''}. Usa # para comentarios.</p>
          <div className="h-[48dvh]"><CodeEditor ariaLabel="Código UML" value={source} onChange={v=>{change(v);setSelected(-1);}} issues={issues} jump={jump}/></div>
        </>}
        {issues.map(i=><button key={`${i.line}-${i.message}`} className="block break-all text-left text-xs text-rose-300 underline" onClick={()=>{setTab(1);setJump({line:i.line,nonce:Date.now()});}}>Línea {i.line}: {i.message}</button>)}
      </aside>}
      <div ref={area} className={`min-w-0 overflow-auto rounded-xl border border-white/10 bg-[#091122] ${large?'h-[72dvh]':'h-[60dvh]'}`}>
        <UmlCanvas items={items} links={links} index={index} canvas={canvas} selected={selected} zoom={zoom} move={update} select={setSelected}/>
      </div>
    </div>
    <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-400">
      <span>{spec.name} · {items.length} elementos · {links.length} conexiones · {issues.length} errores</span>
      <span role="status">{status||'Proyecto local · un borrador por tipo'}</span>
    </div>
  </section>;
}
