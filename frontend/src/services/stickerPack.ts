export type PackAudioSource = 'video' | 'track' | 'mix' | 'none';

export interface PackSequenceEntry {
  order: number;
  name: string;
  kind: 'image' | 'gif' | 'video' | 'track';
  seconds?: number;
  role: 'media' | 'track';
}

export interface PackAudioInfo {
  source: PackAudioSource;
  mutedVideo: boolean;
  mutedTrack: boolean;
  seconds?: number;
  trackName?: string;
}

export interface PackItem {
  image: Blob;
  animated: boolean;
  sound?: Blob;
  sequence?: PackSequenceEntry[];
  audio?: PackAudioInfo;
  /** True when the user intentionally kept the image while muting all audio. */
  silenced?: boolean;
}

export async function packIcon(blob: Blob) {
  const image = new Image();
  image.src = URL.createObjectURL(blob);
  try {
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas no disponible');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, 96, 96);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(
      png => png ? resolve(png) : reject(new Error('PNG no disponible')), 'image/png'));
  } finally { URL.revokeObjectURL(image.src); }
}

export async function stickerZip(items: PackItem[], icon: Blob, name: string) {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  zip.file('icon.png', await icon.arrayBuffer());
  const stickers = [];
  for (const [index, item] of items.entries()) {
    const id = `sticker-${index + 1}`;
    const order = index + 1;
    zip.file(`${id}.webp`, await item.image.arrayBuffer());
    if (item.sound) zip.file(`${id}.ogg`, await item.sound.arrayBuffer());
    const audio = item.audio;
    const mutedSources = {
      video: Boolean(audio?.mutedVideo),
      track: Boolean(audio?.mutedTrack),
    };
    const silenced = item.silenced ?? (!item.sound && (mutedSources.video || mutedSources.track));
    stickers.push({
      order,
      image: `${id}.webp`,
      animated: item.animated,
      sound: item.sound ? `${id}.ogg` : null,
      audio: {
        included: Boolean(item.sound),
        file: item.sound ? `${id}.ogg` : null,
        source: audio?.source ?? (item.sound ? 'track' : 'none'),
        seconds: audio?.seconds ?? null,
        selectedTrack: audio?.trackName ?? null,
        mutedSources,
        silenced,
        note: item.sound
          ? 'El audio Opus viaja en un Ogg separado; el WebP no reproduce sonido.'
          : silenced
            ? 'Sticker entregado sin audio: las fuentes de sonido se silenciaron de forma explícita.'
            : 'Sticker sin pista de audio asociada.',
      },
      sequence: (item.sequence ?? []).map((entry, position) => ({ ...entry, order: entry.order || position + 1 })),
    });
  }
  const manifest = {
    name,
    icon: 'icon.png',
    audioPolicy: 'Los WebP no contienen audio. Cada pista Opus se entrega como Ogg separado con el mismo número de sticker; audio.included y audio.silenced explican el estado de cada elemento.',
    stickers,
  };
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  zip.file('LEEME.txt', [
    'Paquete de stickers VELYXORA.',
    'Extrae el ZIP e importa los WebP en un editor de paquetes compatible con WhatsApp. Usa icon.png como portada.',
    'Conserva el orden de sticker-N.webp indicado en manifest.json; separa estáticos y animados si el editor lo requiere.',
    'El audio Opus (sticker-N.ogg) se entrega aparte con el mismo número de sticker: no se reproduce dentro del WebP.',
    'manifest.json indica qué sticker tiene audio (audio.included), qué fuente sonó (video, track o mix), qué pista se eligió y qué sticker fue silenciado (audio.silenced).',
    'El ZIP es un paquete de recursos, no un instalador automático.',
  ].join('\n'));
  return zip.generateAsync({ type: 'blob' });
}
