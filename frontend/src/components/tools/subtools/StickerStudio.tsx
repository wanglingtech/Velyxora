import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../auth/authContextValue';
import { apiClient } from '../../../services/apiClient';
import { downloadService } from '../../../services/downloadService';
import { formatFileSize } from '../../../services/detectionService';
import { packIcon, stickerZip, type PackItem } from '../../../services/stickerPack';
import { toast } from '../../common/toast';
import { ToolPanel } from '../workspace/ToolWorkspace';
import { workspaceButton as btn } from '../workspace/workspaceStyles';

const field = 'block mt-1 w-full min-w-0 rounded-xl border border-white/10 bg-black/25 px-3 py-3 text-sm text-white';
const save = (blob:Blob, name:string) => downloadService.downloadBlob(blob,name);
type Result = Awaited<ReturnType<typeof apiClient.stickerMedia>>;
const modes = ['Foto','GIF o vídeo','Sonido','Mi paquete'] as const;

function Preview({blob,small=false}:{blob:Blob;small?:boolean}) {
  const [url,setUrl] = useState('');
  useEffect(() => {
    const src = URL.createObjectURL(blob);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  },[blob]);
  if (!url) return null;
  if (blob.type.startsWith('audio/')) return <audio controls src={url} className="w-full min-w-0"/>;
  if (blob.type.startsWith('video/')) return <video controls playsInline src={url} className="max-h-64 w-full"/>;
  return <img src={url} alt="Vista previa" className={small ? 'h-14 w-14' : 'mx-auto max-h-64 max-w-full object-contain'}/>;
}

function MediaEditor({sound,initial,add}:{sound:boolean;initial?:File;add:(blob:Blob)=>void}) {
  const {user} = useAuth();
  const [file,setFile] = useState(initial);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [result,setResult] = useState<Result>();
  const limit = sound && file?.type.startsWith('video/') ? 5 : 10;
  const [seconds,setSeconds] = useState('10');
  async function convert(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || busy) return;
    if (file.size > 25*1024*1024) { setError('Selecciona un archivo de hasta 25 MB.'); return; }
    const form = new FormData(event.currentTarget);
    form.set('file',file);
    form.set('mode',sound ? 'sound' : 'animated');
    if (sound) form.set('fps','10');
    setResult(undefined);
    setBusy(true);
    setError('');
    try { setResult(await apiClient.stickerMedia(form)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo convertir.'); }
    finally { setBusy(false); }
  }
  return <ToolPanel title={sound ? 'Pista de sonido · Ogg/Opus' : 'Sticker animado · WebP'}
    description={sound ? 'Hasta 10 s de audio o 5 s de vídeo. Se guarda aparte y se vincula al sticker en el ZIP.' :
      '512 × 512 · hasta 10 s y 500 KB. Se ajustan calidad y FPS si es necesario.'}>
    <div className="grid min-w-0 gap-5 md:grid-cols-2">
      <form className="min-w-0" onSubmit={convert} onChange={() => { setError(''); setResult(undefined); }}>
        <fieldset disabled={busy} className="grid min-w-0 gap-4 text-sm text-slate-300">
          <label>{sound ? 'MP3, WAV, OGG, M4A o vídeo' : 'GIF, MP4, MOV o WebM'} · 25 MB
            <input type="file" className={field} accept={`${sound ? '.mp3,.wav,.ogg,.m4a' : '.gif'},.mp4,.mov,.webm`}
              onChange={e => { setFile(e.target.files?.[0]); setSeconds('10'); }}/>
          </label>
          {file && <><p className="break-all text-xs">{file.name} · {formatFileSize(file.size)}</p><Preview blob={file}/></>}
          <div className="grid min-w-0 grid-cols-2 gap-3">
            <label>Inicio (s)<input className={field} name="start" type="number" defaultValue="0" min="0" max="600" step="0.1" required/></label>
            <label>Duración (s)<input className={field} name="seconds" type="number" value={Number(seconds)>limit ? limit : seconds}
              onChange={e => setSeconds(e.target.value)} min="0.5" max={limit} step="0.1" required/></label>
            {!sound && <>
              <label>FPS<select className={field} name="fps" defaultValue="12">{[6,10,12,15,20].map(n => <option key={n}>{n}</option>)}</select></label>
              <label>Encuadre<select className={field} name="fit"><option value="contain">Ajustar</option><option value="cover">Recortar</option></select></label>
              <label className="col-span-2">Reproducción<select name="loop" className={field}><option value="repeat">En bucle</option><option value="once">Una vez</option></select></label>
            </>}
          </div>
          <p className="text-xs leading-relaxed">Al generar, se envía el archivo completo al servidor para convertirlo. Se elimina al terminar. {!user && 'Inicia sesión para continuar.'}</p>
          <button disabled={!user || !file || busy} className={`${btn.primary} disabled:opacity-50`}>{busy ? 'Procesando…' : sound ? 'Generar sonido' : 'Generar animación'}</button>
        </fieldset>
      </form>
      <div className="flex min-w-0 flex-col justify-center gap-3 rounded-xl border border-white/10 bg-black/20 p-4 text-center text-sm">
        {error ? <p role="alert" className="text-rose-300">{error}</p> : !result ?
          <p role="status" className="text-slate-400">{busy ? 'Optimizando el archivo…' : 'Aquí verás el resultado.'}</p> :
          <>
            <Preview blob={result.blob}/>
            <p>{formatFileSize(result.blob.size)} · {result.seconds.toFixed(2)} s {result.fps && `· ${result.fps} FPS · calidad ${result.quality}%`}</p>
            {!sound && <progress aria-label="Peso de la animación" max={500*1024} value={result.blob.size} className="w-full accent-indigo-500"/>}
            <button className={btn.secondary} onClick={() => save(result.blob,sound ? 'sonido.ogg' : 'animacion.webp')}>Descargar {sound ? 'Ogg' : 'WebP'}</button>
            <button className={btn.primary} onClick={() => add(result.blob)}>{sound ? 'Usar en mi paquete' : 'Añadir al paquete'}</button>
          </>}
      </div>
    </div>
  </ToolPanel>;
}

export function StickerStudio({initialFile,renderPhoto}:{initialFile?:File;renderPhoto:(add:(blob:Blob)=>void)=>React.ReactNode}) {
  const audio = initialFile?.type.startsWith('audio/');
  const motion = initialFile?.type.startsWith('video/') || initialFile?.type === 'image/gif';
  const [tab,setTab] = useState(audio ? 2 : motion ? 1 : 0);
  const [items,setItems] = useState<PackItem[]>([]);
  const [sound,setSound] = useState<Blob>();
  const [cover,setCover] = useState<Blob>();
  const [name,setName] = useState('Mis stickers');
  const [busy,setBusy] = useState(false);
  function add(image:Blob,animated:boolean) {
    if (items.length >= 30) { toast.error('El paquete ya tiene 30 stickers.'); return; }
    setItems([...items,{image,animated}]);
    toast.success('Sticker añadido a Mi paquete');
  }
  async function exportPack(zip:boolean) {
    setBusy(true);
    try {
      const icon = await packIcon(cover ?? items[0].image);
      if (zip) save(await stickerZip(items,icon,name.trim() || 'Mis stickers'),'stickers.zip');
      else save(icon,'icon.png');
    } catch { toast.error('No se pudo preparar la descarga.'); }
    finally { setBusy(false); }
  }
  return <div className="min-w-0 space-y-4">
    <div className="flex flex-wrap gap-2" role="group" aria-label="Editor de stickers">
      {modes.map((mode,index) => <button key={mode} aria-pressed={index===tab} className={index===tab ? btn.primary : btn.secondary}
        onClick={() => setTab(index)}>{mode}{index===3 && ` (${items.length})`}</button>)}
    </div>
    <div hidden={tab!==0}>{renderPhoto(blob => add(blob,false))}</div>
    <div hidden={tab!==1}><MediaEditor sound={false} initial={motion ? initialFile : undefined} add={blob => add(blob,true)}/></div>
    <div hidden={tab!==2}><MediaEditor sound initial={audio ? initialFile : undefined} add={blob => { setSound(blob); setTab(3); }}/></div>
    {tab===3 && <ToolPanel title={`Mi paquete · ${items.length}/30`} description="Se conserva mientras estés en esta herramienta. El ZIP contiene los archivos, el manifiesto y las instrucciones de uso." bodyClassName="space-y-4">
      <label className="block text-sm">Nombre<input className={field} maxLength={60} value={name} onChange={e => setName(e.target.value)}/></label>
      {sound && <div className="space-y-2 text-sm"><p>Sonido disponible. Elige en qué sticker aplicarlo.</p><Preview blob={sound}/></div>}
      {!items.length && <p className="text-sm text-slate-400">Genera un sticker desde Foto o GIF o vídeo y pulsa «Añadir al paquete».</p>}
      {items.map((item,i) => <div key={i} className="flex flex-wrap items-center gap-2 rounded-xl bg-black/20 p-3">
        <Preview blob={item.image} small/>
        <p className="text-xs">#{i+1} · {item.animated ? 'Animado' : 'Estático'}{item.sound && ' · Con sonido'}</p>
        <button className={btn.secondary} aria-pressed={item.image===(cover ?? items[0].image)} onClick={() => setCover(item.image)}>{item.image===(cover ?? items[0].image) ? '✓ Portada' : 'Usar de portada'}</button>
        {sound && <button className={btn.secondary} onClick={() => setItems(items.map((entry,j) => i===j ? {...entry,sound:item.sound===sound ? undefined : sound} : entry))}>
          {item.sound===sound ? 'Quitar sonido' : item.sound ? 'Reemplazar sonido' : 'Aplicar sonido'}</button>}
        <button className={btn.ghost} onClick={() => { if (item.image===cover) setCover(undefined); setItems(items.filter((_,j) => i!==j)); }}>Eliminar</button>
      </div>)}
      {!!items.length && <div className="flex flex-wrap gap-2">
        <button disabled={busy} className={btn.secondary} onClick={() => void exportPack(false)}>Icono PNG 96 × 96</button>
        <button disabled={busy} className={btn.primary} onClick={() => void exportPack(true)}>Descargar ZIP</button>
      </div>}
    </ToolPanel>}
  </div>;
}
