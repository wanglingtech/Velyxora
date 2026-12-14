import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ENV } from '../config/env';

const run = promisify(execFile);
export class StickerError extends Error {}
const invalid = () => new StickerError('El archivo no tiene un formato compatible o está dañado.');

// Force a single demuxer; never interpret uploaded text as a playlist.
function demuxer(data: Buffer) {
  const head = data.toString('latin1', 0, 12);
  if (/^GIF8[79]a/.test(head)) return 'gif';
  if (head.slice(4,8) === 'ftyp') return 'mov';
  if (data.subarray(0,4).toString('hex') === '1a45dfa3') return 'matroska';
  if (head.startsWith('RIFF') && head.endsWith('WAVE')) return 'wav';
  if (head.startsWith('OggS')) return 'ogg';
  if (head.startsWith('ID3') || (data[0] === 255 && (data[1] & 224) === 224)) return 'mp3';
  throw invalid();
}

export function animationDuration(data: Buffer) {
  if (data.toString('ascii',0,4) !== 'RIFF' || data.toString('ascii',8,16) !== 'WEBPVP8X' ||
      data.length < 30 || data.readUInt32LE(4)+8 !== data.length ||
      data.readUIntLE(24,3) !== 511 || data.readUIntLE(27,3) !== 511) throw invalid();
  let frames = 0, ms = 0;
  for (let pos = 12; pos < data.length;) {
    if (pos+8 > data.length) throw invalid();
    const size = data.readUInt32LE(pos+4);
    if (pos+8+size > data.length) throw invalid();
    if (data.toString('ascii',pos,pos+4) === 'ANMF') {
      if (size < 16) throw invalid();
      frames++;
      ms += data.readUIntLE(pos+20,3);
    }
    pos += 8 + size + (size % 2);
  }
  if (frames < 2 || !ms || ms > 10000) throw new StickerError('Elige un tramo con movimiento de hasta 10 s.');
  return ms / 1000;
}

export async function stickerMedia(data: Buffer, options: Record<string,string>) {
  const format = demuxer(data);
  const sound = options.mode === 'sound';
  const start = Number(options.start), seconds = Number(options.seconds), fps = Number(options.fps);
  if ((!sound && options.mode !== 'animated') || !Number.isFinite(start) || start < 0 || start > 600 ||
      !(seconds >= 0.5 && seconds <= 10) || ![6,10,12,15,20].includes(fps)) {
    throw new StickerError('Revisa el inicio, la duración y los fotogramas por segundo.');
  }
  const dir = await mkdtemp(join(tmpdir(),'vx-sticker-'));
  try {
    const input = join(dir,'source');
    const target = join(dir,sound ? 'sound.ogg' : 'motion.webp');
    await writeFile(input,data);
    const inputArgs = ['-protocol_whitelist','file','-f',format,'-max_pixels','16777216','-i',input];
    const probe = await run(ENV.FFPROBE_PATH, ['-v','error','-of','json','-show_entries',
      'stream=index,codec_type,width,height:stream_disposition=attached_pic',...inputArgs],
      {timeout:8000,windowsHide:true,maxBuffer:65536});
    const streams: {index:number; codec_type:string; width:number; height:number; disposition:{attached_pic:number}}[] =
      JSON.parse(probe.stdout).streams;
    const video = streams.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic);
    const stream = sound ? streams.find(s => s.codec_type === 'audio') : video;
    if (!stream) throw new StickerError(sound ? 'No hay pista de sonido.' : 'Se necesita un GIF o un vídeo.');
    if (video && video.width * video.height > 16777216) throw invalid();
    const duration = Math.min(seconds, sound && video ? 5 : 10);
    const args = ['-nostdin','-v','error','-y','-threads','2',...inputArgs,
      '-ss',String(start),'-t',String(duration),'-map',`0:${stream.index}`,'-map_metadata','-1'];
    const encode = async (flags: string[]) => {
      await run(ENV.FFMPEG_PATH,[...args,...flags,target],{timeout:20000,windowsHide:true,maxBuffer:65536});
      return readFile(target);
    };
    if (sound) {
      const bytes = await encode(['-vn','-ac','1','-ar','48000','-c:a','libopus','-b:a','64k','-f','ogg']);
      if (bytes.toString('ascii',0,4) !== 'OggS' || bytes.toString('ascii',28,36) !== 'OpusHead') throw invalid();
      const last = bytes.lastIndexOf('OggS');
      if (last < 48 || last+14 > bytes.length) throw invalid();
      const samples = Number(bytes.readBigUInt64LE(last+6)) - bytes.readUInt16LE(38);
      if (samples <= 0 || samples > Math.round(duration*48000)) throw new StickerError('No hay audio válido en el tramo seleccionado.');
      return {type:'audio/ogg', content:bytes.toString('base64'), seconds:samples/48000};
    }
    const fit = options.fit === 'cover'
      ? "crop='min(iw,ih)':'min(iw,ih)',scale=512:512"
      : 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black@0';
    for (const [rate,quality] of [[fps,80],[fps,52],[Math.min(fps,10),34],[6,20],[4,10]]) {
      const bytes = await encode(['-an','-vf',`fps=${rate},format=rgba,${fit},setsar=1`,
        '-frames:v',String(Math.floor(duration*rate)),'-c:v','libwebp_anim','-quality',String(quality),
        '-loop',options.loop === 'once' ? '1' : '0']);
      if (bytes.length > 500*1024) continue;
      return {type:'image/webp',content:bytes.toString('base64'),seconds:animationDuration(bytes),fps:rate,quality};
    }
    throw new StickerError('No cabe en 500 KB. Acorta el tramo o elige uno con menos movimiento.');
  } finally {
    await rm(dir,{recursive:true,force:true});
  }
}
