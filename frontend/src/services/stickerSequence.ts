import type { PackSequenceEntry } from './stickerPack';

export type StickerSequenceKind = 'image' | 'gif' | 'video' | 'audio';

export interface StickerSequenceItem {
  id: string;
  file: File;
  kind: StickerSequenceKind;
  /** Duration used for this item (still image display time or video trim). */
  seconds: number;
  /** Natural duration from the browser metadata, when available. */
  naturalSeconds?: number;
  previewUrl?: string;
}

export const STICKER_SEQUENCE_LIMITS = Object.freeze({
  maxItems: 8,
  maxFileBytes: 25 * 1024 * 1024,
  maxTotalBytes: 75 * 1024 * 1024,
  maxSeconds: 10,
  minItemSeconds: 0.2,
  defaultImageSeconds: 2,
});

export const STICKER_MEDIA_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.png,.jpg,.jpeg,.webp,.gif,.mp4,.webm,.mov';
export const STICKER_TRACK_ACCEPT = 'audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,.mp3,.wav,.ogg,.m4a';
export const STICKER_IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp';

const EXTENSION_KINDS: Record<string, StickerSequenceKind> = {
  png: 'image', jpg: 'image', jpeg: 'image', webp: 'image',
  gif: 'gif', mp4: 'video', webm: 'video', mov: 'video',
  mp3: 'audio', wav: 'audio', ogg: 'audio', m4a: 'audio',
};

export function detectStickerSequenceKind(file: Pick<File, 'type' | 'name'>): StickerSequenceKind | null {
  const mime = file.type.toLowerCase();
  if (mime === 'image/png' || mime === 'image/jpeg' || mime === 'image/webp') return 'image';
  if (mime === 'image/gif') return 'gif';
  if (mime === 'video/mp4' || mime === 'video/webm' || mime === 'video/quicktime') return 'video';
  if (['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/mp4', 'audio/x-m4a'].includes(mime)) return 'audio';
  const extension = file.name.split('.').pop()?.toLowerCase() || '';
  return EXTENSION_KINDS[extension] ?? null;
}

export function totalSequenceSeconds(items: Pick<StickerSequenceItem, 'kind' | 'seconds'>[]): number {
  return items.reduce((sum, item) => sum + (Number.isFinite(item.seconds) ? item.seconds : 0), 0);
}

function megabytes(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateStickerComposition(options: {
  mode: 'animated' | 'sound';
  items: Pick<StickerSequenceItem, 'file' | 'kind' | 'seconds'>[];
  track?: File | null;
}): string | null {
  const { mode, items, track } = options;
  if (items.length > STICKER_SEQUENCE_LIMITS.maxItems) {
    return `Puedes combinar como máximo ${STICKER_SEQUENCE_LIMITS.maxItems} elementos por sticker.`;
  }
  if (mode === 'animated' && items.length === 0) return 'Añade al menos una imagen o vídeo.';
  if (mode === 'sound' && items.length === 0 && !track) return 'Añade una pista de audio o un vídeo.';
  let bytes = 0;
  for (const item of items) {
    if (!item.kind) return `Formato no compatible: ${item.file.name}.`;
    if (item.kind === 'audio') {
      return mode === 'sound'
        ? 'Usa el selector de pista de audio para el archivo de sonido.'
        : 'Los archivos de audio van en la pista opcional, no en la secuencia de imagen.';
    }
    if (item.file.size <= 0) return `${item.file.name} está vacío.`;
    if (item.file.size > STICKER_SEQUENCE_LIMITS.maxFileBytes) {
      return `${item.file.name} supera los 25 MB por archivo.`;
    }
    if (!Number.isFinite(item.seconds) || item.seconds < STICKER_SEQUENCE_LIMITS.minItemSeconds || item.seconds > STICKER_SEQUENCE_LIMITS.maxSeconds) {
      return `Ajusta la duración de ${item.file.name} entre 0.2 y 10 s.`;
    }
    bytes += item.file.size;
  }
  if (track) {
    if (detectStickerSequenceKind(track) !== 'audio') return 'La pista debe ser un audio MP3, WAV, OGG o M4A.';
    if (track.size <= 0) return 'La pista de audio está vacía.';
    if (track.size > STICKER_SEQUENCE_LIMITS.maxFileBytes) return 'La pista de audio supera los 25 MB.';
    bytes += track.size;
  }
  if (bytes > STICKER_SEQUENCE_LIMITS.maxTotalBytes) {
    return `El conjunto pesa ${megabytes(bytes)} y supera el límite de 75 MB.`;
  }
  const total = totalSequenceSeconds(items);
  if (total > STICKER_SEQUENCE_LIMITS.maxSeconds + 0.001) {
    return `La secuencia dura ${total.toFixed(1)} s y supera el máximo de 10 s. Ajusta las duraciones.`;
  }
  if ((items.length > 0 || track) && mode === 'sound' && items.length > 0 && items.every((item) => item.kind !== 'video') && !track) {
    return 'Solo las imágenes no tienen sonido: añade una pista de audio o un vídeo.';
  }
  return null;
}

export function buildStickerCompositionForm(options: {
  mode: 'animated' | 'sound';
  items: Pick<StickerSequenceItem, 'file' | 'kind' | 'seconds'>[];
  track?: File | null;
  fps: number;
  fit: 'contain' | 'cover';
  loop: 'repeat' | 'once';
  muteVideo: boolean;
  muteTrack: boolean;
}): FormData {
  const form = new FormData();
  form.set('mode', options.mode);
  form.set('start', '0');
  form.set('seconds', String(Math.max(0.5, Math.min(10, totalSequenceSeconds(options.items) || 10))));
  form.set('fps', String(options.fps));
  form.set('fit', options.fit);
  form.set('loop', options.loop);
  form.set('muteVideo', String(options.muteVideo));
  form.set('muteTrack', String(options.muteTrack));
  if (options.items.length) {
    form.set('itemSeconds', JSON.stringify(options.items.map((item) => Number(item.seconds.toFixed(2)))));
    for (const item of options.items) form.append('files', item.file);
  }
  if (options.track) form.set('track', options.track);
  return form;
}

export function sequenceManifest(items: Pick<StickerSequenceItem, 'file' | 'kind' | 'seconds'>[], track?: File | null): PackSequenceEntry[] {
  const entries: PackSequenceEntry[] = items.map((item, index) => ({
    order: index + 1,
    name: item.file.name,
    kind: item.kind as 'image' | 'gif' | 'video',
    seconds: Number(item.seconds.toFixed(2)),
    role: 'media',
  }));
  if (track) {
    entries.push({
      order: entries.length + 1,
      name: track.name,
      kind: 'track',
      seconds: 0,
      role: 'track',
    });
  }
  return entries;
}

export function moveSequenceItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function probeVideoSeconds(url: string, timeoutMs = 5000): Promise<number | undefined> {
  if (typeof document === 'undefined') return Promise.resolve(undefined);
  return new Promise((resolve) => {
    const video = document.createElement('video');
    let settled = false;
    const finish = (value?: number) => {
      if (settled) return;
      settled = true;
      video.removeAttribute('src');
      video.load();
      resolve(value);
    };
    const timer = setTimeout(() => finish(undefined), timeoutMs);
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.onloadedmetadata = () => {
      clearTimeout(timer);
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined;
      finish(duration);
    };
    video.onerror = () => {
      clearTimeout(timer);
      finish(undefined);
    };
    video.src = url;
  });
}
