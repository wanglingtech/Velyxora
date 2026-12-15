import React,{useEffect,useRef,useState} from 'react';
import {parseDisks,type DiskInfo} from '../../../services/diskHealth';
import {ToolPanel} from '../workspace/ToolWorkspace';
import {workspaceButton as button} from '../workspace/workspaceStyles';

const unit=(v:number|undefined,suffix='')=>v==null?'No disponible':`${v.toLocaleString('es')} ${suffix}`;
type Picker=()=>Promise<FileSystemFileHandle[]>;

function Drive({drive:d}:{drive:DiskInfo}) {
  const rows=[
    ['Estado',d.state],['Capacidad',unit(d.size==null?undefined:d.size/1e9,'GB')],
    ['Temperatura',unit(d.temperature,'°C')],['Desgaste informado',unit(d.wear,'%')],
    ['Tiempo encendido',unit(d.hours,'h')],['Encendidos',unit(d.cycles)],
    ['Errores de lectura sin corregir',unit(d.readErrors)],['Errores de escritura sin corregir',unit(d.writeErrors)],
    ['Errores de medio',unit(d.mediaErrors)],['Firmware',d.firmware||'No disponible'],
  ];
  return <article className="min-w-0 space-y-3 rounded-xl border border-white/10 p-4">
    <h3 className="break-all font-bold">{[d.id,d.model,d.media,d.bus].filter(Boolean).join(' · ')}</h3>
    <p className="text-xs text-slate-400">{d.source} · {d.date || 'Sin fecha en el informe'}</p>
    <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{rows.map(([k,v])=><div className="rounded-lg bg-black/20 p-3" key={k}>
      <dt className="text-xs text-slate-400">{k}</dt><dd className="break-words font-semibold">{v}</dd>
    </div>)}</dl>
    {d.source==='Windows' && d.temperature==null && d.hours==null && <p className="text-sm text-amber-200">Windows no entregó los contadores avanzados. Puede deberse a permisos, al controlador o al adaptador.</p>}
    {!!d.attributes.length && <details><summary>Atributos SMART ATA ({d.attributes.length})</summary>
      {d.attributes.map((a,i)=><p className="break-all py-1 text-xs" key={i}>{a.id} · {a.name} · Valor {a.value??'—'} · Umbral {a.threshold??'—'} · Bruto {a.raw??'—'}</p>)}
    </details>}
  </article>;
}

export default function DiskHealth() {
  const [drives,setDrives]=useState<DiskInfo[]>([]);
  const [selected,setSelected]=useState('all');
  const [error,setError]=useState('');
  const [watch,setWatch]=useState(false);
  const sequence=useRef(0);
  const picker=(window as Window & {showOpenFilePicker?:Picker}).showOpenFilePicker;
  useEffect(()=>()=>{sequence.current++;},[]);
  async function load(files:File[],id:number) {
    if (!files.length || files.length>32 || files.some(f=>f.size>2097152)) throw Error('Selecciona de 1 a 32 informes de hasta 2 MiB cada uno.');
    const list=(await Promise.all(files.map(async f=>parseDisks(await f.text())))).flat();
    if (list.length>128) throw Error('Máximo 128 discos.');
    if (sequence.current===id) { setDrives(list);setError(''); }
  }
  async function follow() {
    if (!picker) return;
    const id=++sequence.current;
    try {
      const [handle]=await picker.call(window);
      setSelected('all');setWatch(true);
      while (id===sequence.current) {
        await load([await handle.getFile()],id);
        await new Promise(resolve=>setTimeout(resolve,10000));
      }
    } catch {if (sequence.current===id) { setWatch(false);setError('No se pudo seguir el archivo. Vuelve a elegir un informe JSON válido.'); }}
  }
  return <ToolPanel title="Salud de SSD, NVMe y HDD" description="Solo lectura local. El navegador no accede al controlador físico. Selecciona un informe de tu equipo para consultar los discos; los datos no se suben.">
    <div className="space-y-4 text-sm">
      <details open={!drives.length}><summary className="cursor-pointer font-medium">Obtener datos reales del sistema</summary>
        <p className="my-2">Windows: descarga y revisa el lector PowerShell. Desde la carpeta de descarga ejecuta <code className="break-all">.\velyxora-disks.ps1</code> y abre el JSON generado. Añade <code>-Watch</code> para actualizarlo cada 30 s. Ctrl+C detiene el lector.</p>
        <a className={button.secondary} href="/downloads/windows/velyxora-disks.ps1" download>Descargar lector para Windows</a>
        <p className="mt-3">Windows, Linux o macOS con smartmontools: identifica tu unidad con <code>smartctl --scan</code>. Genera un archivo por unidad, por ejemplo <code className="break-all">smartctl -a -j /dev/sda &gt; disco.json</code>. Sustituye la ruta por la de tu disco. No compartas los informes: pueden contener números de serie.</p>
      </details>
      <div className="flex flex-wrap gap-2">
        <label className={`${button.primary} relative overflow-hidden`}>Abrir informes JSON<input type="file" multiple accept=".json,application/json" className="absolute inset-0 w-full opacity-0" onChange={event=>{
          const files=Array.from(event.target.files??[]);event.target.value='';
          if (!files.length) return;
          const id=++sequence.current;
          setWatch(false);setSelected('all');setDrives([]);
          void load(files,id).catch(e=>{if(id===sequence.current)setError(e instanceof SyntaxError?'JSON no válido.':e.message);});
        }}/></label>
        {picker && <button className={button.secondary} onClick={()=>{if(watch){sequence.current++;setWatch(false);}else void follow();}}>{watch?'Detener seguimiento':'Seguir archivo actualizado'}</button>}
      </div>
      {error && <p role="alert" className="text-amber-200">{error}</p>}
      {!!drives.length && <>
        <select className="w-full rounded-lg bg-slate-900 p-3" aria-label="Disco" value={selected} onChange={e=>setSelected(e.target.value)}>
          <option value="all">Todos los discos ({drives.length})</option>
          {drives.map((d,i)=><option value={i} key={i}>{d.id} · {d.model}</option>)}
        </select>
        {drives.map((drive,i)=>selected==='all'||selected===String(i)?<Drive drive={drive} key={i}/>:null)}
        <p>El estado corresponde a la fecha indicada. El desgaste no equivale a una predicción de vida útil. Un valor ausente no significa cero.</p>
      </>}
    </div>
  </ToolPanel>;
}
