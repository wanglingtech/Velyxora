import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ENV } from '../config/env';

const run = promisify(execFile);
export class StickerError extends Error {}
const invalid = () => new StickerError('El archivo no tiene un formato compatible o está dañado.');

export const STICKER_LIMITS = Object.freeze({
  maxItems: 8,
  maxFileBytes: 25 * 1024 * 1024,
  maxTotalBytes: 75 * 1024 * 1024,
  minImageSeconds: 0.2,
  maxSeconds: 10,
});

type FormatInfo = {
  demuxer: string;
  ext: string;
  hint: 'image' | 'gif' | 'av' | 'audio';
};

// Force a single demuxer per upload; never interpret uploaded text as a playlist.
function detectFormat(data: Buffer): FormatInfo {
  if (data.length >= 8 && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47
      && data[4] === 0x0d && data[5] === 0x0a && data[6] === 0x1a && data[7] === 0x0a) {
    return { demuxer: 'png_pipe', ext: 'png', hint: 'image' };
  }
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return { demuxer: 'jpeg_pipe', ext: 'jpg', hint: 'image' };
  }
  if (data.length >= 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') {
    return { demuxer: 'webp_pipe', ext: 'webp', hint: 'image' };
  }
  if (data.length >= 6 && /^GIF8[79]a/.test(data.toString('latin1', 0, 6))) {
    return { demuxer: 'gif', ext: 'gif', hint: 'gif' };
  }
  if (data.length >= 12 && data.toString('ascii', 4, 8) === 'ftyp') {
    return { demuxer: 'mov', ext: 'mp4', hint: 'av' };
  }
  if (data.length >= 4 && data.subarray(0, 4).toString('hex') === '1a45dfa3') {
    return { demuxer: 'matroska', ext: 'webm', hint: 'av' };
  }
  if (data.length >= 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WAVE') {
    return { demuxer: 'wav', ext: 'wav', hint: 'audio' };
  }
  if (data.length >= 4 && data.toString('ascii', 0, 4) === 'OggS') {
    return { demuxer: 'ogg', ext: 'ogg', hint: 'audio' };
  }
  if (data.length >= 3 && (data.toString('ascii', 0, 3) === 'ID3'
      || (data[0] === 255 && (data[1] & 224) === 224))) {
    return { demuxer: 'mp3', ext: 'mp3', hint: 'audio' };
  }
  throw invalid();
}

export function animationDuration(data: Buffer) {
  if (data.toString('ascii', 0, 4) !== 'RIFF' || data.toString('ascii', 8, 16) !== 'WEBPVP8X' ||
      data.length < 30 || data.readUInt32LE(4) + 8 !== data.length ||
      data.readUIntLE(24, 3) !== 511 || data.readUIntLE(27, 3) !== 511) throw invalid();
  let frames = 0;
  let ms = 0;
  for (let pos = 12; pos < data.length;) {
    if (pos + 8 > data.length) throw invalid();
    const size = data.readUInt32LE(pos + 4);
    if (pos + 8 + size > data.length) throw invalid();
    if (data.toString('ascii', pos, pos + 4) === 'ANMF') {
      if (size < 16) throw invalid();
      frames++;
      ms += data.readUIntLE(pos + 20, 3);
    }
    pos += 8 + size + (size % 2);
  }
  if (frames < 2 || !ms || ms > 10000) throw new StickerError('Elige un tramo con movimiento de hasta 10 s.');
  return ms / 1000;
}

type ParsedOptions = {
  mode: 'animated' | 'sound';
  start: number;
  seconds: number;
  fps: number;
  fit: 'contain' | 'cover';
  loopOnce: boolean;
  muteVideo: boolean;
  muteTrack: boolean;
  itemSeconds: number[];
};

const truthy = (value: string | undefined) =>
  ['1', 'true', 'on', 'yes'].includes((value || '').trim().toLowerCase());

function parseOptions(options: Record<string, string | undefined>): ParsedOptions {
  const mode = options.mode;
  if (mode !== 'animated' && mode !== 'sound') {
    throw new StickerError('Indica el modo de conversión (animated o sound).');
  }
  const start = Number(options.start ?? 0);
  const seconds = Number(options.seconds ?? 10);
  const fps = Number(options.fps ?? 12);
  if (!Number.isFinite(start) || start < 0 || start > 600 ||
      !(seconds >= 0.5 && seconds <= STICKER_LIMITS.maxSeconds) ||
      ![6, 10, 12, 15, 20].includes(fps)) {
    throw new StickerError('Revisa el inicio, la duración y los fotogramas por segundo.');
  }
  if (options.fit && options.fit !== 'contain' && options.fit !== 'cover') {
    throw new StickerError('El encuadre debe ser contain o cover.');
  }
  if (options.loop && options.loop !== 'repeat' && options.loop !== 'once') {
    throw new StickerError('El bucle debe ser repeat o once.');
  }
  let itemSeconds: number[] = [];
  if (options.itemSeconds !== undefined && options.itemSeconds !== '') {
    let parsed: unknown;
    try { parsed = JSON.parse(options.itemSeconds); } catch {
      throw new StickerError('Las duraciones por elemento no son válidas.');
    }
    if (!Array.isArray(parsed) || parsed.length > STICKER_LIMITS.maxItems * 2) {
      throw new StickerError('Las duraciones por elemento no son válidas.');
    }
    itemSeconds = parsed.map(Number);
    if (itemSeconds.some((value) =>
      !Number.isFinite(value) || value < STICKER_LIMITS.minImageSeconds || value > STICKER_LIMITS.maxSeconds)) {
      throw new StickerError('Cada imagen debe durar entre 0.2 y 10 s.');
    }
  }
  return {
    mode,
    start,
    seconds,
    fps,
    fit: options.fit === 'cover' ? 'cover' : 'contain',
    loopOnce: options.loop === 'once',
    muteVideo: truthy(options.muteVideo),
    muteTrack: truthy(options.muteTrack),
    itemSeconds,
  };
}

type ProbeStream = {
  index: number;
  codec_type: string;
  codec_name?: string;
  width?: number;
  height?: number;
  duration?: string;
  disposition?: { attached_pic?: number };
};

type ProbedInput = {
  path: string;
  format: FormatInfo;
  kind: 'image' | 'gif' | 'video' | 'audio';
  hasAudio: boolean;
  hasVideo: boolean;
  width: number;
  height: number;
  duration: number;
};

function inputArgs(format: FormatInfo, path: string) {
  return ['-protocol_whitelist', 'file', '-f', format.demuxer, '-max_pixels', '16777216', '-i', path];
}

async function probeInput(path: string, format: FormatInfo): Promise<ProbedInput> {
  const probe = await run(ENV.FFPROBE_PATH, ['-v', 'error', '-of', 'json', '-show_entries',
    'stream=index,codec_type,codec_name,width,height,duration:stream_disposition=attached_pic:format=duration',
    ...inputArgs(format, path)], { timeout: 8000, windowsHide: true, maxBuffer: 65536 });
  const parsed = JSON.parse(probe.stdout || '{}') as {
    streams?: ProbeStream[];
    format?: { duration?: string };
  };
  const streams = parsed.streams ?? [];
  const video = streams.find((stream) => stream.codec_type === 'video' && !stream.disposition?.attached_pic);
  const audio = streams.find((stream) => stream.codec_type === 'audio');
  let kind: ProbedInput['kind'];
  if (format.hint === 'image') {
    if (!video) throw invalid();
    kind = 'image';
  } else if (format.hint === 'gif') {
    if (!video) throw invalid();
    kind = 'gif';
  } else if (video) {
    kind = 'video';
  } else if (audio) {
    kind = 'audio';
  } else {
    throw invalid();
  }
  const width = Number(video?.width ?? 0);
  const height = Number(video?.height ?? 0);
  if (video && (!Number.isFinite(width) || !Number.isFinite(height)
      || width < 1 || height < 1 || width * height > 16_777_216)) throw invalid();
  const rawDuration = Number(parsed.format?.duration ?? video?.duration ?? 0);
  return {
    path,
    format,
    kind,
    hasAudio: Boolean(audio),
    hasVideo: Boolean(video),
    width,
    height,
    duration: Number.isFinite(rawDuration) ? rawDuration : 0,
  };
}

type PreparedInput = ProbedInput & { data: Buffer };

function fitFilter(fit: ParsedOptions['fit']) {
  return fit === 'cover'
    ? "crop='min(iw,ih)':'min(iw,ih)',scale=512:512"
    : 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black@0';
}

function oggDuration(bytes: Buffer, limit: number) {
  if (bytes.toString('ascii', 0, 4) !== 'OggS' || bytes.toString('ascii', 28, 36) !== 'OpusHead') throw invalid();
  const last = bytes.lastIndexOf('OggS');
  if (last < 48 || last + 14 > bytes.length) throw invalid();
  const samples = Number(bytes.readBigUInt64LE(last + 6)) - bytes.readUInt16LE(38);
  if (samples <= 0 || samples > Math.round(limit * 48000)) {
    throw new StickerError('No hay audio válido en el tramo seleccionado.');
  }
  return samples / 48000;
}

export type StickerAudioSummary = {
  status: 'included' | 'muted' | 'none';
  source: 'video' | 'track' | 'mix' | 'none';
  muted: { video: boolean; track: boolean };
};

export type StickerMediaResult = {
  type: string;
  content: string;
  seconds: number;
  fps?: number;
  quality?: number;
  audio?: { type: 'audio/ogg'; content: string; seconds: number };
  audioStatus?: StickerAudioSummary['status'];
  audioSource?: StickerAudioSummary['source'];
  muted?: StickerAudioSummary['muted'];
};

export async function stickerMediaBatch(
  mediaFiles: Buffer[],
  trackFile: Buffer | undefined,
  rawOptions: Record<string, string | undefined>,
): Promise<StickerMediaResult> {
  const options = parseOptions(rawOptions);
  if (mediaFiles.length > STICKER_LIMITS.maxItems) {
    throw new StickerError(`Máximo ${STICKER_LIMITS.maxItems} elementos por sticker.`);
  }
  if (mediaFiles.length === 0 && (!trackFile || options.mode !== 'sound')) {
    throw new StickerError('Selecciona al menos un archivo de imagen, vídeo o audio.');
  }
  const allBuffers = [...mediaFiles, ...(trackFile ? [trackFile] : [])];
  let totalBytes = 0;
  for (const buffer of allBuffers) {
    if (buffer.length === 0) throw invalid();
    if (buffer.length > STICKER_LIMITS.maxFileBytes) {
      throw new StickerError('Cada archivo debe pesar como máximo 25 MB.');
    }
    totalBytes += buffer.length;
  }
  if (totalBytes > STICKER_LIMITS.maxTotalBytes) {
    throw new StickerError('El conjunto supera el límite de 75 MB.');
  }

  const dir = await mkdtemp(join(tmpdir(), 'vx-sticker-'));
  try {
    const prepared = async (data: Buffer, name: string): Promise<PreparedInput> => {
      const format = detectFormat(data);
      const path = join(dir, `${name}.${format.ext}`);
      await writeFile(path, data);
      return { ...(await probeInput(path, format)), data };
    };

    const preparedMedia: PreparedInput[] = [];
    for (const [index, data] of mediaFiles.entries()) {
      preparedMedia.push(await prepared(data, `item-${index}`));
    }
    const preparedTrack = trackFile ? await prepared(trackFile, 'track') : undefined;

    if (preparedTrack && (preparedTrack.kind === 'image' || preparedTrack.kind === 'gif' || !preparedTrack.hasAudio)) {
      throw new StickerError('La pista debe ser un archivo de audio válido.');
    }

    let media = preparedMedia;
    let track = preparedTrack;
    if (options.mode === 'sound') {
      const audioItems = media.filter((item) => item.kind === 'audio');
      if (audioItems.length) {
        if (track || audioItems.length > 1 || media.length !== 1) {
          throw new StickerError('Usa una sola pista de audio separada del resto de elementos.');
        }
        track = audioItems[0];
        media = [];
      }
    } else if (media.some((item) => item.kind === 'audio')) {
      throw new StickerError('Usa la pista de audio para archivos de sonido.');
    }

    // Sound mode historically returned only Ogg/Opus. When the user attaches
    // still/GIF media, keep those images by building the WebP sticker too and
    // delivering the generated track alongside it; video-only/official track
    // extraction remains audio-only for backwards compatibility.
    const soundWithVisuals = options.mode === 'sound' && media.some((item) => item.kind === 'image' || item.kind === 'gif');
    if (soundWithVisuals) {
      const videoHasAudio = media.some((item) => item.kind === 'video' && item.hasAudio);
      const trackHasAudio = Boolean(track?.hasAudio);
      const useOriginal = !options.muteVideo && videoHasAudio;
      const useTrack = !options.muteTrack && trackHasAudio;
      if (!videoHasAudio && !trackHasAudio) {
        throw new StickerError('Añade una pista de audio o un vídeo con sonido para generar el sticker.');
      }
      if (!useOriginal && !useTrack) {
        throw new StickerError('El audio está silenciado. Activa el vídeo o la pista para generar el sonido.');
      }
    }

    let audioSummary: StickerAudioSummary = {
      status: 'none',
      source: 'none',
      muted: { video: options.muteVideo, track: options.muteTrack },
    };

    const audioLimit = Math.min(
      options.seconds,
      media.some((item) => item.kind === 'video') ? 5 : 10,
    );
    const buildAudio = async (): Promise<{ bytes: Buffer; seconds: number } | null> => {
      const hasOriginalAudio = media.some((item) => item.kind === 'video' && item.hasAudio);
      const hasTrackAudio = Boolean(track?.hasAudio);
      const potential = hasOriginalAudio || hasTrackAudio;
      if (!potential) return null;
      const useOriginal = !options.muteVideo && hasOriginalAudio;
      const useTrack = !options.muteTrack && hasTrackAudio;
      if (!useOriginal && !useTrack) {
        audioSummary = {
          status: 'muted',
          source: 'none',
          muted: { video: options.muteVideo, track: options.muteTrack },
        };
        return null;
      }
      const source: StickerAudioSummary['source'] =
        useOriginal && useTrack ? 'mix' : useOriginal ? 'video' : 'track';
      const sourceCount = media.length + (track ? 1 : 0);
      const seek = sourceCount === 1 && options.start > 0 ? `start=${options.start}:` : '';
      const audioInput = (item: PreparedInput) =>
        ['-protocol_whitelist', 'file', '-f', item.format.demuxer, '-max_pixels', '16777216', '-i', item.path];
      const inputs: string[] = [];
      for (const item of media) inputs.push(...audioInput(item));
      if (track) inputs.push(...audioInput(track));
      const graph: string[] = [];
      const normalize = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=mono';
      const originalLabels: string[] = [];
      if (useOriginal) {
        for (const [index, item] of media.entries()) {
          if (item.kind !== 'video' || !item.hasAudio) continue;
          const label = `orig${index}`;
          graph.push(`[${index}:a:0]atrim=${seek}duration=${audioLimit},asetpts=PTS-STARTPTS,${normalize}[${label}]`);
          originalLabels.push(label);
        }
      }
      let originalLabel: string | null = null;
      if (originalLabels.length === 1) originalLabel = originalLabels[0];
      else if (originalLabels.length > 1) {
        originalLabel = 'orig';
        graph.push(`${originalLabels.map((label) => `[${label}]`).join('')}concat=n=${originalLabels.length}:v=0:a=1[${originalLabel}]`);
      }
      let trackLabel: string | null = null;
      if (useTrack && track) {
        trackLabel = 'trk';
        graph.push(`[${media.length}:a:0]atrim=${seek}duration=${audioLimit},asetpts=PTS-STARTPTS,${normalize}[${trackLabel}]`);
      }
      if (originalLabel && trackLabel) {
        graph.push(`[${originalLabel}][${trackLabel}]amix=inputs=2:duration=longest:dropout_transition=0,atrim=duration=${audioLimit},asetpts=PTS-STARTPTS[aout]`);
      } else {
        const singleLabel = originalLabel || trackLabel;
        graph.push(`[${singleLabel}]atrim=duration=${audioLimit},asetpts=PTS-STARTPTS[aout]`);
      }
      const target = join(dir, 'sound.ogg');
      await run(ENV.FFMPEG_PATH, ['-nostdin', '-v', 'error', '-y', '-threads', '2', ...inputs,
        '-filter_complex', graph.join(';'), '-map', '[aout]', '-vn', '-ac', '1', '-ar', '48000',
        '-c:a', 'libopus', '-b:a', '64k', '-f', 'ogg', target],
        { timeout: 25000, windowsHide: true, maxBuffer: 65536 });
      const bytes = await readFile(target);
      const seconds = oggDuration(bytes, audioLimit);
      audioSummary = {
        status: 'included',
        source,
        muted: { video: options.muteVideo, track: options.muteTrack },
      };
      return { bytes, seconds };
    };

    if (options.mode === 'sound' && !soundWithVisuals) {
      const encoded = await buildAudio();
      if (!encoded) {
        if (audioSummary.status === 'muted') {
          throw new StickerError('El audio está silenciado. Activa el vídeo o la pista para generar sonido.');
        }
        throw new StickerError('No hay pista de sonido.');
      }
      return {
        type: 'audio/ogg',
        content: encoded.bytes.toString('base64'),
        seconds: encoded.seconds,
        audioStatus: audioSummary.status,
        audioSource: audioSummary.source,
        muted: audioSummary.muted,
      };
    }

    if (media.length === 0) throw new StickerError('Selecciona al menos una imagen o vídeo.');
    if (media.some((item) => item.kind === 'audio')) throw invalid();
    const clipDurations = media.map((item, index) => {
      const explicit = options.itemSeconds[index];
      if (explicit !== undefined) return explicit;
      if (item.kind === 'image') return 2;
      return Math.max(0.2, Math.min(item.duration || options.seconds, options.seconds));
    });
    const mediaTotal = clipDurations.reduce((sum, value) => sum + value, 0);
    if (mediaTotal > STICKER_LIMITS.maxSeconds + 0.001) {
      throw new StickerError('La secuencia completa supera los 10 s permitidos.');
    }
    const limit = Math.min(options.seconds, STICKER_LIMITS.maxSeconds);
    const target = join(dir, 'motion.webp');
    const loopFlag = options.loopOnce ? '1' : '0';

    const encodeAnimation = async (rate: number, quality: number) => {
      const inputs: string[] = [];
      const graph: string[] = [];
      for (const [index, item] of media.entries()) {
        if (item.kind === 'image') {
          const duration = clipDurations[index];
          inputs.push('-f', item.format.demuxer, '-loop', '1', '-framerate', String(options.fps),
            '-t', String(duration), '-i', item.path);
          graph.push(`[${index}:v]fps=${options.fps},${fitFilter(options.fit)},setsar=1,trim=duration=${duration},setpts=PTS-STARTPTS[v${index}]`);
        } else if (item.kind === 'gif') {
          const duration = clipDurations[index];
          const itemStart = media.length === 1 && options.start > 0 ? options.start : 0;
          inputs.push('-protocol_whitelist', 'file', '-f', item.format.demuxer, '-max_pixels', '16777216', '-i', item.path);
          graph.push(`[${index}:v]fps=${options.fps},${fitFilter(options.fit)},setsar=1,trim=start=${itemStart}:duration=${duration},setpts=PTS-STARTPTS[v${index}]`);
        } else {
          const itemStart = media.length === 1 && options.start > 0 ? options.start : 0;
          const duration = clipDurations[index];
          inputs.push('-protocol_whitelist', 'file', '-f', item.format.demuxer, '-max_pixels', '16777216', '-i', item.path);
          graph.push(`[${index}:v]fps=${options.fps},${fitFilter(options.fit)},setsar=1,trim=start=${itemStart}:duration=${duration},setpts=PTS-STARTPTS[v${index}]`);
        }
      }
      const labels = media.map((_, index) => `[v${index}]`).join('');
      const joined = media.length > 1 ? `${labels}concat=n=${media.length}:v=1:a=0,` : labels;
      graph.push(`${joined}fps=${rate},trim=duration=${limit},format=rgba[out]`);
      await run(ENV.FFMPEG_PATH, ['-nostdin', '-v', 'error', '-y', '-threads', '2', ...inputs,
        '-filter_complex', graph.join(';'), '-map', '[out]', '-an',
        '-frames:v', String(Math.max(1, Math.floor(limit * rate))),
        '-c:v', 'libwebp_anim', '-quality', String(quality), '-loop', loopFlag, target],
        { timeout: 30000, windowsHide: true, maxBuffer: 65536 });
      return readFile(target);
    };

    const still = soundWithVisuals && media.length === 1 && media[0].kind === 'image';
    let answer: StickerMediaResult | null = null;
    for (const [rate, quality] of [[options.fps, 80], [options.fps, 52], [Math.min(options.fps, 10), 34], [6, 20], [4, 10]] as const) {
      const bytes = await encodeAnimation(rate, quality);
      if (bytes.length > (still ? 100 : 500) * 1024) continue;
      answer = {
        type: 'image/webp',
        content: bytes.toString('base64'),
        seconds: still ? Math.min(limit, mediaTotal) : animationDuration(bytes),
        fps: still ? undefined : rate,
        quality,
      };
      break;
    }
    if (!answer) {
      if (still) throw new StickerError('La foto supera 100 KB. Prueba con una imagen más sencilla.');
      throw new StickerError('No cabe en 500 KB. Acorta el tramo o elige uno con menos movimiento.');
    }
    const audio = await buildAudio();
    if (audio) {
      answer.audio = {
        type: 'audio/ogg',
        content: audio.bytes.toString('base64'),
        seconds: audio.seconds,
      };
    } else if (soundWithVisuals) {
      throw new StickerError('No hay pista de sonido para acompañar el sticker.');
    }
    answer.audioStatus = audioSummary.status;
    answer.audioSource = audioSummary.source;
    answer.muted = audioSummary.muted;
    return answer;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function stickerMedia(
  data: Buffer,
  options: Record<string, string>,
): Promise<StickerMediaResult> {
  return stickerMediaBatch([data], undefined, options);
}
