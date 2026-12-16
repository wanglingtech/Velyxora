import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Download,
  Film,
  ImagePlus,
  Loader2,
  Music,
  Plus,
  Share2,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '../../../auth/authContextValue';
import { apiClient } from '../../../services/apiClient';
import { downloadService } from '../../../services/downloadService';
import { formatFileSize } from '../../../services/detectionService';
import { shareService, toShareFile } from '../../../services/shareService';
import { packIcon, stickerZip, type PackAudioInfo, type PackItem, type PackSequenceEntry } from '../../../services/stickerPack';
import {
  buildStickerCompositionForm,
  detectStickerSequenceKind,
  moveSequenceItem,
  probeVideoSeconds,
  sequenceManifest,
  STICKER_MEDIA_ACCEPT,
  STICKER_SEQUENCE_LIMITS,
  STICKER_TRACK_ACCEPT,
  totalSequenceSeconds,
  validateStickerComposition,
  type StickerSequenceItem,
  type StickerSequenceKind,
} from '../../../services/stickerSequence';
import { toast } from '../../common/toast';
import { ToolPanel } from '../workspace/ToolWorkspace';
import { workspaceButton as btn } from '../workspace/workspaceStyles';

const field = 'block mt-1 w-full min-w-0 rounded-xl border border-white/10 bg-black/25 px-3 py-3 text-sm text-white';
const save = (blob: Blob, name: string) => downloadService.downloadBlob(blob, name);
type Result = Awaited<ReturnType<typeof apiClient.stickerMedia>>;
const modes = ['Foto', 'GIF o vídeo', 'Sonido', 'Mi paquete'] as const;

const kindLabels: Record<StickerSequenceKind, string> = {
  image: 'Imagen',
  gif: 'GIF',
  video: 'Vídeo',
  audio: 'Audio',
};

type AddPayload =
  | {
      kind: 'image';
      image: Blob;
      sound?: Blob;
      animated: boolean;
      sequence: PackSequenceEntry[];
      audio?: PackAudioInfo;
      silenced: boolean;
    }
  | { kind: 'sound'; sound: Blob };

function Preview({ blob, small = false }: { blob: Blob; small?: boolean }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const src = URL.createObjectURL(blob);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [blob]);
  if (!url) return null;
  if (blob.type.startsWith('audio/')) return <audio controls src={url} className="w-full min-w-0" />;
  if (blob.type.startsWith('video/')) return <video controls playsInline src={url} className="max-h-64 w-full" />;
  return <img src={url} alt="Vista previa" className={small ? 'h-14 w-14 rounded-lg object-contain' : 'mx-auto max-h-64 max-w-full object-contain'} />;
}

function FileDrop({
  label,
  hint,
  accept,
  multiple = false,
  icon,
  disabled = false,
  compact = false,
  onFiles,
}: {
  label: string;
  hint: string;
  accept: string;
  multiple?: boolean;
  icon: React.ReactNode;
  disabled?: boolean;
  compact?: boolean;
  onFiles: (files: File[]) => void;
}) {
  return (
    <label
      className={`group relative flex min-w-0 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-indigo-400/30 bg-gradient-to-br from-indigo-500/[0.10] via-[#141726] to-[#0a0c14] px-4 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-colors hover:border-indigo-300/70 hover:from-indigo-500/[0.16] focus-within:ring-2 focus-within:ring-indigo-400/60 ${compact ? 'min-h-32 gap-1.5 py-4' : 'min-h-48 gap-2 py-6'} ${disabled ? 'pointer-events-none opacity-60' : ''}`}
    >
      <span className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-indigo-300/60 to-transparent" />
      <span className={`grid place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-indigo-300 shadow-inner shadow-black/30 ${compact ? 'h-9 w-9' : 'h-12 w-12'}`}>
        {icon}
      </span>
      <span className="text-sm font-semibold text-white">{label}</span>
      <span className="max-w-md text-xs leading-relaxed text-slate-400">{hint}</span>
      <span className="mt-1 inline-flex min-h-9 items-center gap-2 rounded-lg border border-white/10 bg-[#161922] px-3 text-xs font-medium text-slate-200 transition-colors group-hover:bg-[#1d2130]">
        <Upload className="h-3.5 w-3.5" /> {multiple ? 'Elegir archivos' : 'Seleccionar archivo'}
      </span>
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          if (files.length) onFiles(files);
        }}
      />
    </label>
  );
}

function SequenceList({
  items,
  onChange,
  disabled,
  onRemove,
}: {
  items: StickerSequenceItem[];
  onChange: (items: StickerSequenceItem[]) => void;
  onRemove: (item: StickerSequenceItem) => void;
  disabled: boolean;
}) {
  if (!items.length) return null;
  return (
    <ol className="min-w-0 space-y-2" aria-label="Orden de la secuencia">
      {items.map((item, index) => (
        <li key={item.id} className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-white/[0.07] bg-[#0b0d15]/80 p-3">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-indigo-500/15 text-[11px] font-bold text-indigo-200" aria-label={`Posición ${index + 1}`}>
            {index + 1}
          </span>
          <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-white/10 bg-black/30">
            {item.kind === 'video' ? (
              <video src={item.previewUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" />
            ) : (
              <img src={item.previewUrl} alt="" className="h-full w-full object-contain" />
            )}
          </div>
          <div className="min-w-0 flex-1 basis-40">
            <p className="truncate text-xs font-medium text-slate-100" title={item.file.name}>{item.file.name}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {kindLabels[item.kind]} · {formatFileSize(item.file.size)}
              {item.kind === 'video' && item.naturalSeconds ? ` · original ${item.naturalSeconds.toFixed(1)} s` : ''}
            </p>
          </div>
          <label className="w-28 shrink-0 text-[11px] text-slate-400">
            {item.kind === 'video' ? 'Usar (s)' : 'Duración (s)'}
            <input
              type="number"
              min={STICKER_SEQUENCE_LIMITS.minItemSeconds}
              max={STICKER_SEQUENCE_LIMITS.maxSeconds}
              step="0.1"
              value={item.seconds}
              disabled={disabled}
              onChange={(event) => {
                const value = Number(event.target.value);
                onChange(items.map((entry) => entry.id === item.id
                  ? { ...entry, seconds: Number.isFinite(value) ? value : entry.seconds }
                  : entry));
              }}
              className="mt-1 block min-h-9 w-full rounded-lg border border-white/10 bg-black/30 px-2 text-xs text-white"
            />
          </label>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" className={btn.ghost} disabled={disabled || index === 0} aria-label={`Subir ${item.file.name}`} title="Subir" onClick={() => onChange(moveSequenceItem(items, index, -1))}>
              <ArrowUp className="h-4 w-4" />
            </button>
            <button type="button" className={btn.ghost} disabled={disabled || index === items.length - 1} aria-label={`Bajar ${item.file.name}`} title="Bajar" onClick={() => onChange(moveSequenceItem(items, index, 1))}>
              <ArrowDown className="h-4 w-4" />
            </button>
            <button type="button" className={`${btn.ghost} text-rose-300 hover:text-rose-200`} disabled={disabled} aria-label={`Quitar ${item.file.name}`} title="Quitar" onClick={() => onRemove(item)}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </li>
      ))}
    </ol>
  );
}

function AudioControls({
  hasVideo,
  track,
  muteVideo,
  setMuteVideo,
  muteTrack,
  setMuteTrack,
  disabled,
  sound,
}: {
  hasVideo: boolean;
  track: File | null;
  muteVideo: boolean;
  setMuteVideo: (value: boolean) => void;
  muteTrack: boolean;
  setMuteTrack: (value: boolean) => void;
  disabled: boolean;
  sound: boolean;
}) {
  if (!hasVideo && !track) return null;
  const bothMuted = muteVideo && muteTrack;
  const summary = bothMuted
    ? sound
      ? 'Ambas fuentes están silenciadas: activa una para generar sonido.'
      : 'El sticker conservará la imagen y se entregará sin audio (silenciado).'
    : muteVideo
      ? 'Sonará solo la pista de audio seleccionada.'
      : muteTrack
        ? 'Sonará solo el audio original de los vídeos.'
        : hasVideo && track
          ? 'Se mezclarán el audio original del vídeo y la pista de audio.'
          : track
            ? 'Sonará la pista de audio seleccionada.'
            : 'Sonará el audio original del vídeo si existe.';
  return (
    <div className="min-w-0 space-y-3 rounded-xl border border-white/[0.08] bg-black/20 p-4">
      <div>
        <p className="text-sm font-semibold text-white">Audio y silencio selectivo</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">El WebP no contiene sonido: la pista Opus se guarda aparte y el manifiesto indicará qué sonó o se silenció.</p>
      </div>
      <div className="flex flex-wrap gap-3 text-xs text-slate-200">
        {hasVideo && (
          <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3">
            <input type="checkbox" checked={muteVideo} disabled={disabled} onChange={(event) => setMuteVideo(event.target.checked)} className="accent-indigo-500" />
            Silenciar audio del vídeo
          </label>
        )}
        {track && (
          <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3">
            <input type="checkbox" checked={muteTrack} disabled={disabled} onChange={(event) => setMuteTrack(event.target.checked)} className="accent-indigo-500" />
            Silenciar pista de audio
          </label>
        )}
      </div>
      {hasVideo && track && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn.secondary} disabled={disabled} onClick={() => { setMuteVideo(false); setMuteTrack(true); }}><Volume2 className="h-3.5 w-3.5" /> Solo vídeo</button>
          <button type="button" className={btn.secondary} disabled={disabled} onClick={() => { setMuteVideo(true); setMuteTrack(false); }}><Music className="h-3.5 w-3.5" /> Solo pista</button>
          <button type="button" className={btn.secondary} disabled={disabled} onClick={() => { setMuteVideo(false); setMuteTrack(false); }}><Volume2 className="h-3.5 w-3.5" /> Mezclar</button>
          <button type="button" className={btn.secondary} disabled={disabled} onClick={() => { setMuteVideo(true); setMuteTrack(true); }}><VolumeX className="h-3.5 w-3.5" /> Silenciar todo</button>
        </div>
      )}
      <p className={`text-xs leading-relaxed ${bothMuted ? 'text-amber-200' : 'text-slate-400'}`} role="status">{summary}</p>
    </div>
  );
}

function MediaEditor({ sound, initial, add }: { sound: boolean; initial?: File; add: (payload: AddPayload) => void }) {
  const { user } = useAuth();
  const [items, setItems] = useState<StickerSequenceItem[]>([]);
  const [track, setTrack] = useState<File | null>(null);
  const [fps, setFps] = useState(12);
  const [fit, setFit] = useState<'contain' | 'cover'>('contain');
  const [loop, setLoop] = useState<'repeat' | 'once'>('repeat');
  const [muteVideo, setMuteVideo] = useState(false);
  const [muteTrack, setMuteTrack] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<Result>();
  const urlsRef = useRef<string[]>([]);
  const created = useRef(0);
  const processedInitial = useRef<File | null>(null);

  const trackUrl = useMemo(() => (track ? URL.createObjectURL(track) : ''), [track]);
  useEffect(() => () => { if (trackUrl) URL.revokeObjectURL(trackUrl); }, [trackUrl]);
  useEffect(() => () => { urlsRef.current.forEach((url) => URL.revokeObjectURL(url)); }, []);

  const makeItem = useCallback((file: File, kind: StickerSequenceKind): StickerSequenceItem => {
    const url = URL.createObjectURL(file);
    urlsRef.current.push(url);
    created.current += 1;
    const item: StickerSequenceItem = {
      id: `item-${Date.now()}-${created.current}`,
      file,
      kind,
      seconds: kind === 'image' || kind === 'gif' ? STICKER_SEQUENCE_LIMITS.defaultImageSeconds : 2,
      previewUrl: url,
    };
    if (kind === 'video') {
      void probeVideoSeconds(url).then((duration) => {
        if (!duration) return;
        setItems((current) => current.map((entry) => entry.id === item.id
          ? { ...entry, naturalSeconds: duration, seconds: Math.min(STICKER_SEQUENCE_LIMITS.maxSeconds, Math.max(0.2, Number(duration.toFixed(1)))) }
          : entry));
      });
    }
    return item;
  }, []);

  const appendFiles = useCallback((files: File[]) => {
    setError('');
    setResult(undefined);
    const nextItems = [...items];
    let nextTrack = track;
    for (const file of files) {
      const kind = detectStickerSequenceKind(file);
      if (!kind) {
        setError(`Formato no compatible: ${file.name}.`);
        continue;
      }
      if (kind === 'audio') {
        if (sound || nextItems.length === 0) {
          if (nextTrack && sound) {
            setError('Usa una sola pista de audio; sustituye o quita la actual.');
            continue;
          }
          nextTrack = file;
          continue;
        }
        setError('El audio va en la pista opcional, no en la secuencia de imágenes.');
        continue;
      }
      if (nextItems.length >= STICKER_SEQUENCE_LIMITS.maxItems) {
        setError(`Máximo ${STICKER_SEQUENCE_LIMITS.maxItems} elementos por sticker.`);
        break;
      }
      nextItems.push(makeItem(file, kind));
    }
    setItems(nextItems);
    if (nextTrack !== track) {
      setTrack(nextTrack);
      setMuteTrack(false);
    }
  }, [items, makeItem, sound, track]);

  useEffect(() => {
    if (!initial || processedInitial.current === initial) return;
    processedInitial.current = initial;
    appendFiles([initial]);
  }, [appendFiles, initial]);

  const removeItem = (item: StickerSequenceItem) => {
    if (item.previewUrl) {
      urlsRef.current = urlsRef.current.filter((url) => url !== item.previewUrl);
      URL.revokeObjectURL(item.previewUrl);
    }
    setItems((current) => current.filter((entry) => entry.id !== item.id));
    setResult(undefined);
  };

  const totalSeconds = totalSequenceSeconds(items);
  const hasVideo = items.some((item) => item.kind === 'video');
  const validationError = validateStickerComposition({ mode: sound ? 'sound' : 'animated', items, track });
  const bothMuted = muteVideo && muteTrack;

  async function convert(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setResult(undefined);
    if (!user) { setError('Inicia sesión para convertir en el servidor.'); return; }
    if (validationError) { setError(validationError); return; }
    if (sound && bothMuted) { setError('Activa el audio del vídeo o de la pista para generar sonido.'); return; }
    setBusy(true);
    try {
      for (const [index, item] of items.entries()) {
        setProgressLabel(`Validando ${index + 1}/${items.length}: ${item.file.name}`);
      }
      if (track) setProgressLabel(`Validando pista: ${track.name}`);
      const form = buildStickerCompositionForm({
        mode: sound ? 'sound' : 'animated',
        items,
        track,
        fps,
        fit,
        loop,
        muteVideo,
        muteTrack,
      });
      setProgressLabel('Convirtiendo en el servidor. El archivo temporal se elimina al terminar.');
      const converted = await apiClient.stickerMedia(form);
      setResult(converted);
      setProgressLabel('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo convertir.');
      setProgressLabel('');
    } finally {
      setBusy(false);
    }
  }

  async function shareResultToWhatsApp() {
    if (!result) return;
    const audioOnly = result.blob.type.startsWith('audio/');
    const primaryName = audioOnly ? 'sonido.ogg' : 'sticker.webp';
    const files = [toShareFile(result.blob, primaryName)];
    if (result.audio) files.push(toShareFile(result.audio.blob, 'audio.ogg'));
    try {
      const outcome = await shareService.shareToWhatsApp({
        files,
        text: 'Sticker de VELYXORA',
        download: () => {
          save(result.blob, primaryName);
          if (result.audio) save(result.audio.blob, 'audio.ogg');
        },
      });
      if (outcome.status === 'fallback') {
        toast.info(
          'Compartir directo no disponible',
          outcome.opened
            ? 'Descargamos los archivos y abrimos WhatsApp; adjúntalos manualmente en el chat.'
            : 'Descargamos los archivos. Abre WhatsApp y adjúntalos manualmente.',
        );
      }
    } catch {
      toast.error('No se pudo compartir en WhatsApp', 'Descarga los archivos y adjúntalos manualmente.');
    }
  }

  function addResult() {
    if (!result) return;
    if (result.blob.type.startsWith('audio/')) {
      add({ kind: 'sound', sound: result.blob });
      return;
    }
    const sequence = sequenceManifest(items, track);
    const audioInfo: PackAudioInfo | undefined = result.audio
      ? {
          source: result.audioSource ?? (track ? 'track' : 'video'),
          mutedVideo: muteVideo,
          mutedTrack: muteTrack,
          seconds: result.audio.seconds,
          trackName: track?.name,
        }
      : undefined;
    add({
      kind: 'image',
      image: result.blob,
      sound: result.audio?.blob,
      animated: Boolean(result.fps),
      sequence,
      audio: audioInfo,
      silenced: !result.audio && (bothMuted || result.audioStatus === 'muted'),
    });
  }

  const disabled = busy;
  const hasTrackOrVideo = Boolean(track || hasVideo);
  const resultIsAudioOnly = Boolean(result && result.blob.type.startsWith('audio/'));
  const showAnimationOptions = !sound || items.some((item) => item.kind === 'image' || item.kind === 'gif');
  return (
    <ToolPanel
      title={sound ? 'Sonido y sticker · Ogg/Opus' : 'Sticker animado · WebP'}
      description={sound
        ? 'Sin imágenes genera una pista Ogg/Opus para aplicar a otros stickers. Si añades imágenes, también crea el sticker WebP con esa secuencia y el audio. Hasta 10 s (5 s de audio si hay vídeo).'
        : 'Una o varias imágenes o vídeos en orden. 512 × 512, hasta 10 s y 500 KB; el audio se entrega aparte en Ogg.'}
    >
      <form className="min-w-0" onSubmit={convert} noValidate>
        <fieldset disabled={disabled || !user} className="min-w-0 space-y-4">
          <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="min-w-0 space-y-4">
              {sound && (
                <div className="min-w-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-300">Pista de audio</p>
                    {track && <button type="button" className={btn.ghost} onClick={() => { setTrack(null); setMuteTrack(false); setResult(undefined); }}><Trash2 className="h-3.5 w-3.5" /> Quitar pista</button>}
                  </div>
                  {!track ? (
                    <FileDrop
                      compact
                      label="Seleccionar pista de audio"
                      hint="MP3, WAV, OGG o M4A · hasta 25 MB"
                      accept={STICKER_TRACK_ACCEPT}
                      icon={<Music className="h-5 w-5" />}
                      disabled={disabled}
                      onFiles={(files) => {
                        const audio = files.find((file) => detectStickerSequenceKind(file) === 'audio');
                        if (!audio) { setError('Selecciona un audio MP3, WAV, OGG o M4A.'); return; }
                        setError('');
                        setResult(undefined);
                        setTrack(audio);
                        setMuteTrack(false);
                      }}
                    />
                  ) : (
                    <div className="min-w-0 space-y-2 rounded-xl border border-white/[0.08] bg-black/20 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="min-w-0 break-all font-medium text-slate-200"><Music className="mr-1 inline h-3.5 w-3.5 text-indigo-300" />{track.name} · {formatFileSize(track.size)}</span>
                        <label className={`${btn.ghost} cursor-pointer`}>
                          Cambiar<input type="file" accept={STICKER_TRACK_ACCEPT} className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file && detectStickerSequenceKind(file) === 'audio') { setTrack(file); setMuteTrack(false); setResult(undefined); } }} />
                        </label>
                      </div>
                      <audio controls src={trackUrl} className="w-full min-w-0" />
                    </div>
                  )}
                </div>
              )}

              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-300">
                    {sound ? 'Imágenes para acompañar (opcional)' : 'Secuencia de imágenes o vídeos'}
                  </p>
                  {items.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400"><Clock className="h-3.5 w-3.5" /> {items.length}/{STICKER_SEQUENCE_LIMITS.maxItems} · {totalSeconds.toFixed(1)} s</span>
                  )}
                </div>
                {!items.length ? (
                  <FileDrop
                    label={sound ? 'Añadir imágenes para el sticker' : 'Seleccionar imágenes o vídeos'}
                    hint={`${sound ? 'Opcional: si añades imágenes se genera el sticker WebP con esa secuencia y el audio. Los vídeos aportan su audio. ' : 'Puedes añadir varias imágenes, GIF o vídeos y reordenarlos. '}PNG, JPG, WebP, GIF, MP4, MOV o WebM · máx. 8 elementos, 25 MB cada uno, 75 MB en total`}
                    accept={STICKER_MEDIA_ACCEPT}
                    multiple
                    icon={sound ? <Film className="h-5 w-5" /> : <ImagePlus className="h-5 w-5" />}
                    disabled={disabled}
                    onFiles={appendFiles}
                  />
                ) : (
                  <>
                    <SequenceList items={items} onChange={(next) => { setItems(next); setResult(undefined); }} onRemove={removeItem} disabled={disabled} />
                    <FileDrop
                      compact
                      label="Añadir más elementos"
                      hint="Imágenes, GIF o vídeos · se añaden al final de la secuencia."
                      accept={STICKER_MEDIA_ACCEPT}
                      multiple
                      icon={<Plus className="h-5 w-5" />}
                      disabled={disabled}
                      onFiles={appendFiles}
                    />
                  </>
                )}
              </div>

              {!sound && (
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-300">Pista de audio (opcional)</p>
                    {track && <button type="button" className={btn.ghost} onClick={() => { setTrack(null); setMuteTrack(false); setResult(undefined); }}><Trash2 className="h-3.5 w-3.5" /> Quitar pista</button>}
                  </div>
                  {!track ? (
                    <FileDrop
                      compact
                      label="Añadir pista de audio"
                      hint="Opcional: MP3, WAV, OGG o M4A · hasta 25 MB. Se guarda aparte del WebP."
                      accept={STICKER_TRACK_ACCEPT}
                      icon={<Music className="h-5 w-5" />}
                      disabled={disabled}
                      onFiles={(files) => {
                        const audio = files.find((file) => detectStickerSequenceKind(file) === 'audio');
                        if (!audio) { setError('Selecciona un audio MP3, WAV, OGG o M4A.'); return; }
                        setError('');
                        setResult(undefined);
                        setTrack(audio);
                        setMuteTrack(false);
                      }}
                    />
                  ) : (
                    <div className="min-w-0 space-y-2 rounded-xl border border-white/[0.08] bg-black/20 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="min-w-0 break-all text-slate-200"><Music className="mr-1 inline h-3.5 w-3.5 text-indigo-300" />{track.name} · {formatFileSize(track.size)}</span>
                        <label className={`${btn.ghost} cursor-pointer`}>
                          Cambiar<input type="file" accept={STICKER_TRACK_ACCEPT} className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file && detectStickerSequenceKind(file) === 'audio') { setTrack(file); setMuteTrack(false); setResult(undefined); } }} />
                        </label>
                      </div>
                      <audio controls src={trackUrl} className="w-full min-w-0" />
                    </div>
                  )}
                </div>
              )}

              {hasTrackOrVideo && (
                <AudioControls
                  hasVideo={hasVideo}
                  track={track}
                  muteVideo={muteVideo}
                  setMuteVideo={(value) => { setMuteVideo(value); setResult(undefined); }}
                  muteTrack={muteTrack}
                  setMuteTrack={(value) => { setMuteTrack(value); setResult(undefined); }}
                  disabled={disabled}
                  sound={sound}
                />
              )}
            </div>

            <aside className="min-w-0 space-y-4 rounded-2xl border border-white/[0.08] bg-[#0d0f18] p-4">
              {showAnimationOptions && (
                <div className="grid min-w-0 grid-cols-2 gap-3">
                  <label className="text-xs text-slate-300">FPS
                    <select className={field} value={fps} onChange={(event) => { setFps(Number(event.target.value)); setResult(undefined); }}>
                      {[6, 10, 12, 15, 20].map((value) => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </label>
                  <label className="text-xs text-slate-300">Encuadre
                    <select className={field} value={fit} onChange={(event) => { setFit(event.target.value as 'contain' | 'cover'); setResult(undefined); }}>
                      <option value="contain">Ajustar</option>
                      <option value="cover">Recortar</option>
                    </select>
                  </label>
                  <label className="col-span-2 text-xs text-slate-300">Reproducción
                    <select className={field} value={loop} onChange={(event) => { setLoop(event.target.value as 'repeat' | 'once'); setResult(undefined); }}>
                      <option value="repeat">En bucle</option>
                      <option value="once">Una vez</option>
                    </select>
                  </label>
                </div>
              )}

              <div className="rounded-xl border border-white/[0.07] bg-black/20 p-3 text-xs leading-relaxed text-slate-400">
                <p className="flex items-center gap-2 font-semibold text-slate-200"><Clock className="h-3.5 w-3.5 text-indigo-300" /> Duración total: {totalSeconds.toFixed(1)} / 10 s</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full rounded-full ${totalSeconds > 10 ? 'bg-rose-400' : 'bg-indigo-500'}`} style={{ width: `${Math.min(100, (totalSeconds / 10) * 100)}%` }} />
                </div>
                <p className="mt-2">Cada elemento y el conjunto se validan antes de enviar. El ZIP conserva el orden y el manifiesto explica el audio.</p>
              </div>

              {validationError && <p role="alert" className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-200">{validationError}</p>}
              {error && <p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3 text-sm leading-relaxed text-rose-300">{error}</p>}
              <p className="text-xs leading-relaxed text-slate-400">Al generar se envían los archivos al servidor con tu sesión y CSRF; el directorio temporal se elimina al terminar. {!user && 'Inicia sesión para continuar.'}</p>
              <button type="submit" disabled={disabled || Boolean(validationError) || !user} className={`${btn.primary} w-full disabled:opacity-50`}>
                {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Convirtiendo.</> : <><Upload className="h-4 w-4" /> {sound ? 'Generar sonido' : 'Generar animación'}</>}
              </button>
              {progressLabel && <p role="status" className="break-words text-xs leading-relaxed text-indigo-200">{progressLabel}</p>}

              {result && (
                <div className="min-w-0 space-y-3 rounded-xl border border-white/[0.08] bg-black/25 p-3 text-center text-sm">
                  <Preview blob={result.blob} />
                  <p className="text-xs text-slate-300">
                    {formatFileSize(result.blob.size)} · {result.seconds.toFixed(2)} s
                    {result.fps ? ` · ${result.fps} FPS` : ''}{result.quality ? ` · calidad ${result.quality}%` : ''}
                  </p>
                  {!resultIsAudioOnly && <progress aria-label="Peso de la animación" max={500 * 1024} value={result.blob.size} className="w-full accent-indigo-500" />}
                  {result.audio && (
                    <div className="space-y-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2 text-left">
                      <p className="text-xs font-medium text-emerald-200"><Volume2 className="mr-1 inline h-3.5 w-3.5" /> Audio Ogg adjunto ({result.audioSource === 'mix' ? 'mezcla' : result.audioSource === 'track' ? 'pista' : 'vídeo'} · {formatFileSize(result.audio.blob.size)} · {result.audio.seconds.toFixed(2)} s)</p>
                      <Preview blob={result.audio.blob} />
                    </div>
                  )}
                  {!resultIsAudioOnly && !result.audio && (
                    <p className={`text-xs ${result.audioStatus === 'muted' ? 'text-amber-200' : 'text-slate-400'}`}>
                      {result.audioStatus === 'muted' ? <><VolumeX className="mr-1 inline h-3.5 w-3.5" /> Audio silenciado: el sticker se guardará con la imagen y sin sonido.</> : 'Sin pista de audio para este resultado.'}
                    </p>
                  )}
                  <div className="grid gap-2">
                    {resultIsAudioOnly ? (
                      <>
                        <button type="button" className={btn.secondary} onClick={() => save(result.blob, 'sonido.ogg')}><Download className="h-4 w-4" /> Descargar Ogg</button>
                        <button type="button" className={btn.secondary} onClick={() => void shareResultToWhatsApp()}><Share2 className="h-4 w-4" /> Compartir en WhatsApp</button>
                        <button type="button" className={btn.primary} onClick={addResult}><CheckCircle2 className="h-4 w-4" /> Usar en mi paquete</button>
                      </>
                    ) : (
                      <>
                        <button type="button" className={btn.secondary} onClick={() => save(result.blob, 'animacion.webp')}><Download className="h-4 w-4" /> Descargar WebP</button>
                        {result.audio && <button type="button" className={btn.secondary} onClick={() => save(result.audio!.blob, 'audio.ogg')}><Download className="h-4 w-4" /> Descargar Ogg</button>}
                        <button type="button" className={btn.secondary} onClick={() => void shareResultToWhatsApp()}><Share2 className="h-4 w-4" /> Compartir en WhatsApp</button>
                        <button type="button" className={btn.primary} onClick={addResult}><Plus className="h-4 w-4" /> Añadir al paquete</button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </aside>
          </div>
        </fieldset>
      </form>
    </ToolPanel>
  );
}

const audioSourceLabel: Record<PackAudioInfo['source'], string> = {
  video: 'audio del vídeo',
  track: 'pista de audio',
  mix: 'mezcla de fuentes',
  none: 'sin fuente',
};

export function StickerStudio({ initialFile, renderPhoto }: { initialFile?: File; renderPhoto: (add: (blob: Blob) => void) => React.ReactNode }) {
  const audio = initialFile?.type.startsWith('audio/');
  const motion = initialFile?.type.startsWith('video/') || initialFile?.type === 'image/gif';
  const [tab, setTab] = useState(audio ? 2 : motion ? 1 : 0);
  const [items, setItems] = useState<PackItem[]>([]);
  const [sound, setSound] = useState<Blob>();
  const [cover, setCover] = useState<Blob>();
  const [name, setName] = useState('Mis stickers');
  const [busy, setBusy] = useState(false);

  function addPhoto(blob: Blob) {
    if (items.length >= 30) { toast.error('El paquete ya tiene 30 stickers.'); return; }
    setItems([...items, { image: blob, animated: false }]);
    toast.success('Sticker añadido a Mi paquete');
  }

  function addFromEditor(payload: AddPayload) {
    if (payload.kind === 'sound') {
      setSound(payload.sound);
      setTab(3);
      toast.success('Sonido generado y listo para aplicar.');
      return;
    }
    if (items.length >= 30) { toast.error('El paquete ya tiene 30 stickers.'); return; }
    setItems([...items, {
      image: payload.image,
      animated: payload.animated,
      sound: payload.sound,
      sequence: payload.sequence,
      audio: payload.audio,
      silenced: payload.silenced,
    }]);
    toast.success('Sticker añadido a Mi paquete');
  }

  function applySound(index: number) {
    if (!sound) return;
    setItems(items.map((entry, position) => position === index ? {
      ...entry,
      sound: entry.sound === sound ? undefined : sound,
      audio: entry.sound === sound ? undefined : { source: 'track', mutedVideo: false, mutedTrack: false, trackName: 'Pista generada' },
      silenced: false,
    } : entry));
  }

  function silence(index: number) {
    setItems(items.map((entry, position) => position === index ? {
      ...entry,
      sound: undefined,
      silenced: true,
      audio: entry.audio ? { ...entry.audio, source: 'none' } : { source: 'none', mutedVideo: true, mutedTrack: true },
    } : entry));
  }

  async function exportPack(zip: boolean) {
    setBusy(true);
    try {
      const icon = await packIcon(cover ?? items[0].image);
      if (zip) save(await stickerZip(items, icon, name.trim() || 'Mis stickers'), 'stickers.zip');
      else save(icon, 'icon.png');
    } catch {
      toast.error('No se pudo preparar la descarga.');
    } finally {
      setBusy(false);
    }
  }

  async function sharePackOnWhatsApp() {
    setBusy(true);
    try {
      const icon = await packIcon(cover ?? items[0].image);
      const blob = await stickerZip(items, icon, name.trim() || 'Mis stickers');
      const outcome = await shareService.shareToWhatsApp({
        files: [toShareFile(blob, 'stickers.zip')],
        text: 'Paquete de stickers de VELYXORA',
        download: () => save(blob, 'stickers.zip'),
      });
      if (outcome.status === 'fallback') {
        toast.info(
          'Compartir directo no disponible',
          outcome.opened
            ? 'Descargamos el ZIP y abrimos WhatsApp; adjúntalo manualmente en el chat.'
            : 'Descargamos el ZIP. Abre WhatsApp y adjúntalo manualmente.',
        );
      }
    } catch {
      toast.error('No se pudo preparar el ZIP para compartir.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Editor de stickers">
        {modes.map((mode, index) => (
          <button
            key={mode}
            type="button"
            aria-pressed={index === tab}
            className={index === tab ? btn.primary : btn.secondary}
            onClick={() => setTab(index)}
          >
            {mode}{index === 3 && ` (${items.length})`}
          </button>
        ))}
      </div>
      <div hidden={tab !== 0}>{renderPhoto(addPhoto)}</div>
      <div hidden={tab !== 1}><MediaEditor sound={false} initial={motion ? initialFile : undefined} add={addFromEditor} /></div>
      <div hidden={tab !== 2}><MediaEditor sound initial={audio ? initialFile : undefined} add={addFromEditor} /></div>
      {tab === 3 && (
        <ToolPanel title={`Mi paquete · ${items.length}/30`} description="Se conserva mientras estás en esta herramienta. El ZIP contiene los archivos, el manifiesto y las instrucciones de uso." bodyClassName="space-y-4">
          <label className="block text-sm">Nombre
            <input className={field} maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          {sound && (
            <div className="space-y-2 rounded-xl border border-indigo-400/20 bg-indigo-500/[0.06] p-3 text-sm">
              <p className="flex items-center gap-2 font-medium text-indigo-100"><Volume2 className="h-4 w-4" /> Sonido disponible</p>
              <p className="text-xs text-slate-400">Elige en qué sticker aplicarlo. La pista se guarda aparte del WebP.</p>
              <Preview blob={sound} />
            </div>
          )}
          {!items.length && (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-white/10 bg-[#0b0d15]/70 p-6 text-center text-sm text-slate-400">
              <AlertTriangle className="h-5 w-5 text-amber-300" />
              Genera un sticker desde Foto, GIF o vídeo, o desde Sonido con imágenes, y pulsa «Añadir al paquete».
            </div>
          )}
          {items.map((item, index) => {
            const hasSound = Boolean(item.sound);
            const silenced = Boolean(item.silenced) || (!hasSound && (item.audio?.mutedVideo || item.audio?.mutedTrack));
            return (
              <div key={index} className="min-w-0 space-y-3 rounded-xl border border-white/[0.07] bg-black/20 p-3">
                <div className="flex min-w-0 flex-wrap items-center gap-3">
                  <Preview blob={item.image} small />
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="text-xs font-medium text-slate-100">#{index + 1} · {item.animated ? 'Animado' : 'Estático'}</p>
                    <p className="mt-0.5 break-words text-[11px] text-slate-400">
                      {hasSound ? `Con audio (${audioSourceLabel[item.audio?.source ?? 'track']})` : silenced ? 'Audio silenciado explícitamente' : 'Sin audio'}
                      {item.audio?.trackName ? ` · ${item.audio.trackName}` : ''}
                    </p>
                    {item.sequence && item.sequence.length > 0 && (
                      <p className="mt-1 break-words text-[11px] leading-relaxed text-slate-500">
                        Orden: {item.sequence.map((entry) => `${entry.order}. ${entry.name}${entry.role === 'track' ? ' (pista)' : ''}`).join(' → ')}
                      </p>
                    )}
                  </div>
                  <button type="button" className={btn.secondary} aria-pressed={item.image === (cover ?? items[0].image)} onClick={() => setCover(item.image)}>
                    {item.image === (cover ?? items[0].image) ? 'Portada' : 'Usar de portada'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sound && (
                    <button type="button" className={btn.secondary} onClick={() => applySound(index)}>
                      {item.sound === sound ? 'Quitar sonido' : hasSound ? 'Reemplazar sonido' : 'Aplicar sonido'}
                    </button>
                  )}
                  {hasSound && (
                    <button type="button" className={btn.secondary} onClick={() => silence(index)}>
                      <VolumeX className="h-3.5 w-3.5" /> Silenciar
                    </button>
                  )}
                  <button type="button" className={`${btn.ghost} text-rose-300 hover:text-rose-200`} onClick={() => { if (item.image === cover) setCover(undefined); setItems(items.filter((_, position) => position !== index)); }}>
                    <Trash2 className="h-3.5 w-3.5" /> Eliminar
                  </button>
                </div>
              </div>
            );
          })}
          {!!items.length && (
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} className={btn.secondary} onClick={() => void exportPack(false)}>Icono PNG 96 × 96</button>
              <button type="button" disabled={busy} className={btn.primary} onClick={() => void exportPack(true)}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Descargar ZIP</button>
              <button type="button" disabled={busy} className={btn.secondary} onClick={() => void sharePackOnWhatsApp()}><Share2 className="h-4 w-4" /> Compartir en WhatsApp</button>
            </div>
          )}
          <p className="rounded-xl border border-white/[0.06] bg-black/20 p-3 text-xs leading-relaxed text-slate-400">
            El ZIP conserva el orden de los stickers y de cada secuencia. El manifiesto indica qué sticker tiene audio Ogg, qué fuente sonó y cuál fue silenciado. WhatsApp guarda el audio aparte: el WebP no reproduce sonido. «Compartir en WhatsApp» usa el menú del sistema si el navegador permite adjuntar archivos; si no, descarga los archivos y abre un chat para adjuntarlos manualmente.
          </p>
        </ToolPanel>
      )}
    </div>
  );
}
