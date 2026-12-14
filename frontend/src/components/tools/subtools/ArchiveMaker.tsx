import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ToolPanel } from '../workspace/ToolWorkspace';
import { workspaceButton as button } from '../workspace/workspaceStyles';
import { formatFileSize } from '../../../services/detectionService';
import { downloadService } from '../../../services/downloadService';
import { checkFiles, droppedFiles, outputName, prepareEntries, type ArchiveEvent, type ArchiveFormat } from '../../../services/archiveService';
import license from '7z-wasm/License.txt?url';

const field = 'mt-1 min-h-11 w-full min-w-0 rounded-xl border border-white/10 bg-[#08090d] px-3 text-sm text-white';
const action = `${button.ghost} disabled:opacity-30`;

export default function ArchiveMaker({initialFile}:{initialFile:File|null}) {
  const [files,setFiles] = useState<File[]>(() => initialFile ? [initialFile] : []);
  const [format,setFormat] = useState<ArchiveFormat>('zip');
  const [level,setLevel] = useState(5);
  const [keep,setKeep] = useState(true);
  const [name,setName] = useState('archivo');
  const [result,setResult] = useState<Blob>();
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const [reading,setReading] = useState(false);
  const [progress,setProgress] = useState<number>();
  const worker = useRef<Worker|null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const entries = useMemo(() => prepareEntries(files,keep),[files,keep]);
  const total = files.reduce((n,file) => n+file.size,0);
  const filename = outputName(name,format);
  const limitError = files.length ? checkFiles(files) : '';

  useEffect(() => {
    const prevent = (e:DragEvent) => e.preventDefault();
    window.addEventListener('dragover',prevent);
    window.addEventListener('drop',prevent);
    return () => {
      worker.current?.terminate();
      window.removeEventListener('dragover',prevent);
      window.removeEventListener('drop',prevent);
    };
  },[]);

  function reset() {
    setMessage('');
    setResult(undefined);
    setProgress(undefined);
  }
  function update(next:File[]) {
    reset();
    setFiles(next);
  }
  function add(selected:File[]) {
    const error = checkFiles([...files,...selected]);
    if (!selected.length || error) {
      setMessage(error || 'No se encontraron archivos en la selección.');
      return;
    }
    update([...files,...selected]);
  }
  function choose(e:React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files?.length) add(Array.from(e.target.files));
    e.target.value = '';
  }
  async function drop(e:React.DragEvent) {
    e.preventDefault();
    if (busy || reading) return;
    setReading(true);
    try { add(await droppedFiles(e.dataTransfer)); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'No se pudo leer la carpeta. Usa el selector.'); }
    finally { setReading(false); }
  }
  function move(index:number, step:number) {
    const next = [...files];
    [next[index],next[index+step]] = [next[index+step],next[index]];
    update(next);
  }
  function stop() {
    worker.current?.terminate();
    worker.current = null;
    setBusy(false);
  }
  function compress() {
    if (busy || reading || checkFiles(files)) return;
    reset();
    setBusy(true);
    const fail = () => {
      stop();
      setMessage(format === '7z' ? 'No se pudo ejecutar 7z. Prueba ZIP o un paquete menor.' : 'No se pudo crear el ZIP. Prueba con menos archivos.');
    };
    try {
      const task = format === 'zip'
        ? new Worker(new URL('../../../services/zip.worker.ts',import.meta.url),{type:'module'})
        : new Worker(new URL('../../../services/sevenZip.worker.ts',import.meta.url),{type:'module'});
      worker.current = task;
      task.onerror = task.onmessageerror = fail;
      task.onmessage = ({data}:MessageEvent<ArchiveEvent>) => {
        if (worker.current !== task) return;
        if ('progress' in data) { setProgress(data.progress); return; }
        stop();
        if ('error' in data) setMessage(data.error);
        else setResult(data.result);
      };
      task.postMessage({entries,level});
    } catch { fail(); }
  }
  return <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]" onDrop={drop} onDragOver={e => e.preventDefault()}>
    <ToolPanel title={`Contenido · ${files.length} archivos`} description={`${formatFileSize(total)} de 256 MB · hasta 2.000 archivos`}
      actions={<button className={action} disabled={!files.length || busy || reading} onClick={() => update([])}>Vaciar</button>}>
      <fieldset disabled={busy || reading} className="min-w-0 space-y-3">
        <div className="rounded-xl border-2 border-dashed border-indigo-400/30 bg-indigo-500/5 p-4 text-center">
          <p className="mb-3 text-sm text-slate-300">{reading ? 'Leyendo selección…' : 'Arrastra archivos o carpetas aquí'}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <input hidden type="file" multiple ref={picker} onChange={choose}/>
            <input hidden type="file" multiple ref={folder} {...{webkitdirectory:''}} onChange={choose}/>
            <button className={button.primary} onClick={() => picker.current?.click()}>Añadir archivos</button>
            <button className={button.secondary} onClick={() => folder.current?.click()}>Añadir carpeta</button>
          </div>
        </div>
        <label className="flex min-h-10 items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={keep} onChange={e => { reset(); setKeep(e.target.checked); }}/> Conservar carpetas
        </label>
        {entries.length > 0 && <ol className="max-h-[46dvh] divide-y divide-white/10 overflow-y-auto">
          {entries.map(({file,path},i) => <li key={i} className="flex flex-wrap items-center gap-2 py-2">
            <div className="min-w-0 flex-1 basis-36">
              <p className="break-all text-sm text-white">{path}</p>
              <p className="text-xs text-slate-400">{formatFileSize(file.size)}</p>
            </div>
            <div className="flex gap-1">
              <button aria-label={`Subir ${path}`} className={action} disabled={!i} onClick={() => move(i,-1)}>↑</button>
              <button aria-label={`Bajar ${path}`} className={action} disabled={i===files.length-1} onClick={() => move(i,1)}>↓</button>
              <button aria-label={`Quitar ${path}`} className={action} onClick={() => update(files.filter((_,j) => j!==i))}>Quitar</button>
            </div>
          </li>)}
        </ol>}
        <p className="text-xs text-slate-400">Se muestran las rutas finales. Los nombres repetidos se numeran. Las carpetas vacías se omiten.</p>
      </fieldset>
    </ToolPanel>
    <ToolPanel title="Crear archivo" bodyClassName="space-y-4 text-sm text-slate-300">
      <fieldset disabled={busy || reading} className="grid min-w-0 gap-4">
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Formato">
          {(['zip','7z'] as const).map(value => <button key={value} aria-pressed={format===value}
            className={format===value ? button.primary : button.secondary} onClick={() => { if (format!==value) reset(); setFormat(value); }}>{value==='zip'?'ZIP':'7z'}</button>)}
        </div>
        <label>Nombre<input className={field} maxLength={100} value={name} onChange={e => setName(e.target.value)}/></label>
        <label>Compresión<select className={field} value={level} onChange={e => { reset(); setLevel(+e.target.value); }}>
          <option value={0}>Sin compresión</option><option value={1}>Rápida</option>
          <option value={5}>Equilibrada</option><option value={9}>Máxima</option>
        </select></label>
        <p className="break-all text-xs text-indigo-200">{filename}</p>
        {format==='7z' && <p className="text-xs">Requiere WebAssembly. <a className="underline" href={license} target="_blank" rel="noreferrer">Licencia 7-Zip</a> · <a className="underline" href="https://github.com/use-strict/7z-wasm">Código fuente</a></p>}
        {(total >= 64*1024*1024 || level===9) && <p className="text-xs text-amber-200">La compresión puede usar varias veces el tamaño de entrada en memoria. En móviles, usa paquetes pequeños y compresión rápida.</p>}
        {!busy && <button className={`${button.primary} disabled:opacity-40`} disabled={!files.length || !!limitError} onClick={compress}>Comprimir</button>}
      </fieldset>
      {busy && <div className="space-y-2">
        <p role="status">Comprimiendo… {progress !== undefined && `${progress}%`}</p>
        <progress aria-label="Progreso" max={100} value={progress} className="w-full accent-indigo-500"/>
        <button className={button.secondary} onClick={stop}>Cancelar</button>
      </div>}
      {(message || limitError) && <p role="alert" className="break-words text-rose-300">{message || limitError}</p>}
      {result && <div className="space-y-3 rounded-xl bg-emerald-500/10 p-3">
        <p role="status" className="text-emerald-200">Listo · {formatFileSize(result.size)}</p>
        <button className={`${button.primary} w-full`} onClick={() => downloadService.downloadBlob(result,filename)}>Descargar {format}</button>
      </div>}
    </ToolPanel>
  </div>;
}
