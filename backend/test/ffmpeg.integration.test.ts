import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import request from "supertest";
import { serverFFmpegEngine } from "../src/engines/ServerFFmpegEngine";
import { isFfprobeAvailable, probeMedia } from "../src/utils/mediaProbe";
import { ENV } from "../src/config/env";
import { backendApp } from "../src/app";
import { storageService } from "../src/services/storageService";

const run = (binary: string, args: string[]) => new Promise<void>((resolve, reject) => {
  const child = spawn(binary, args, { windowsHide: true });
  let stderr = "";
  child.stderr.on("data", (chunk) => { stderr += chunk.toString(); });
  child.once("error", reject);
  child.once("close", (code) => code === 0 ? resolve() : reject(new Error(stderr.slice(-1000))));
});

async function e2eConvert(inputPath: string, inputName: string, mime: string, toolId: string, targetFormat: string, options: Record<string, unknown>, expectedMime: RegExp) {
  const upload = await request(backendApp).post(`/api/uploads?toolId=${encodeURIComponent(toolId)}`).attach("file", inputPath, { filename: inputName, contentType: mime });
  assert.equal(upload.status, 201);
  const started = await request(backendApp).post("/api/conversions").send({ fileId: upload.body.data.fileId, toolId, targetFormat, options });
  assert.equal(started.status, 202, started.body?.error?.message);
  let job: any;
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    job = (await request(backendApp).get(`/api/jobs/${started.body.data.id}`)).body.data;
    if (["COMPLETED", "FAILED"].includes(job.status)) break;
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  assert.equal(job.status, "COMPLETED", job.error);
  assert.ok(job.output.fileId && job.output.size > 0);
  const download = await request(backendApp).get(`/api/download/${job.output.fileId}`);
  assert.equal(download.status, 200);
  assert.match(download.headers["content-type"], expectedMime);
  assert.match(download.headers["content-disposition"], /attachment/);
  assert.ok(Number(download.headers["content-length"]) > 0);
  const probe = await probeMedia(job.output.path);
  storageService.deleteFile(job.output.fileId);
  return probe;
}

test("stickers: GIF, vídeo y sonido con límites verificados por HTTP", async context => {
  if (!await serverFFmpegEngine.isAvailable() || !await isFfprobeAvailable()) {
    context.skip("Se requieren FFmpeg y FFprobe");
    return;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vx-sticker-test-"));
  context.after(() => fs.rmSync(dir, {recursive:true,force:true}));
  const gif = path.join(dir,"move.gif"), wav = path.join(dir,"tone.wav"), video = path.join(dir,"test.mp4");
  await run(ENV.FFMPEG_PATH, ["-f","lavfi","-i","testsrc=size=120x80:rate=10:duration=2",gif]);
  await run(ENV.FFMPEG_PATH, ["-f","lavfi","-i","sine=duration=11",wav]);
  await run(ENV.FFMPEG_PATH, ["-f","lavfi","-i","testsrc2=size=320x180:rate=12:duration=11","-i",wav,"-c:v","libx264","-c:a","aac",video]);
  const convert = (file:string, mode:string, seconds="10") => request(backendApp)
    .post("/api/stickers").field("mode",mode).field("start","0.5").field("seconds",seconds)
    .field("fps","12").field("fit",file===gif ? "cover" : "contain").field("loop","once").attach("file",file);
  for (const source of [gif, video]) {
    const response = await convert(source,"animated");
    assert.equal(response.status,200,response.body.error?.message);
    const {content,seconds} = response.body.data;
    const webp = Buffer.from(content,"base64");
    assert.equal(webp.toString("ascii",8,12),"WEBP");
    assert.equal(webp.readUIntLE(24,3)+1,512);
    assert.equal(webp.readUIntLE(27,3)+1,512);
    assert.ok(webp.length<=500*1024 && webp.includes("ANMF"));
    assert.equal(webp.readUInt16LE(webp.indexOf("ANIM")+12),1);
    assert.ok(seconds>0 && seconds<=(source===gif ? 1.6 : 10));
  }
  for (const source of [wav, video]) {
    const response = await convert(source,"sound");
    assert.equal(response.status,200,response.body.error?.message);
    const ogg = Buffer.from(response.body.data.content,"base64");
    assert.ok(ogg.includes("OpusHead") && ogg.toString("ascii",0,4)==="OggS");
    assert.equal(response.body.data.seconds,source===video ? 5 : 10);
  }
  assert.equal((await convert(gif,"sound")).status,422);
  assert.equal((await convert(video,"animated","11")).status,422);
});

test("stickers 6.1: secuencias ordenadas, pista combinada, silencios y límites", async context => {
  if (!await serverFFmpegEngine.isAvailable() || !await isFfprobeAvailable()) {
    context.skip("Se requieren FFmpeg y FFprobe");
    return;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vx-sticker-seq-test-"));
  context.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const png1 = path.join(dir, "uno.png"), png2 = path.join(dir, "dos.png");
  const wav = path.join(dir, "track.wav"), clip = path.join(dir, "clip.mp4");
  await run(ENV.FFMPEG_PATH, ["-y", "-f", "lavfi", "-i", "color=c=red:s=160x160:d=1", "-frames:v", "1", png1]);
  await run(ENV.FFMPEG_PATH, ["-y", "-f", "lavfi", "-i", "color=c=blue:s=160x160:d=1", "-frames:v", "1", png2]);
  await run(ENV.FFMPEG_PATH, ["-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=6", wav]);
  await run(ENV.FFMPEG_PATH, ["-y", "-f", "lavfi", "-i", "testsrc2=size=160x120:rate=10:duration=3",
    "-f", "lavfi", "-i", "sine=frequency=660:duration=3",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", clip]);
  const post = () => request(backendApp).post("/api/stickers");
  for (const pictures of [[png1], [png1, png2]]) {
    const form = post().field("mode", "sound").field("seconds", "4");
    for (const picture of pictures) form.attach("files", picture);
    const response = await form.attach("track", wav);
    assert.equal(response.status, 200, response.body.error?.message);
    assert.equal(Buffer.from(response.body.data.content, "base64").toString("ascii", 8, 12), "WEBP");
    assert.equal(Buffer.from(response.body.data.audio.content, "base64").toString("ascii", 0, 4), "OggS");
  }

  const sequence = await post().field("mode", "animated").field("seconds", "3").field("fps", "10")
    .field("fit", "contain").field("loop", "repeat").field("itemSeconds", "[1,2]")
    .field("muteVideo", "false").field("muteTrack", "false")
    .attach("files", png1).attach("files", png2).attach("track", wav);
  assert.equal(sequence.status, 200, sequence.body.error?.message);
  const webp = Buffer.from(sequence.body.data.content, "base64");
  assert.equal(webp.toString("ascii", 8, 12), "WEBP");
  assert.ok(webp.length <= 500 * 1024 && webp.includes("ANMF"));
  assert.ok(sequence.body.data.seconds >= 2.7 && sequence.body.data.seconds <= 3.2, `seconds=${sequence.body.data.seconds}`);
  assert.equal(sequence.body.data.audioStatus, "included");
  assert.equal(sequence.body.data.audioSource, "track");
  assert.equal(sequence.body.data.muted.track, false);
  const ogg = Buffer.from(sequence.body.data.audio.content, "base64");
  assert.equal(ogg.toString("ascii", 0, 4), "OggS");
  assert.ok(ogg.includes("OpusHead"));
  assert.ok(sequence.body.data.audio.seconds >= 2.6 && sequence.body.data.audio.seconds <= 3.2);

  const muted = await post().field("mode", "animated").field("seconds", "3").field("fps", "10")
    .field("itemSeconds", "[1,2]").field("muteTrack", "true")
    .attach("files", png1).attach("files", png2).attach("track", wav);
  assert.equal(muted.status, 200, muted.body.error?.message);
  assert.equal(muted.body.data.audioStatus, "muted");
  assert.equal(muted.body.data.audioSource, "none");
  assert.equal(muted.body.data.audio, undefined);
  assert.equal(muted.body.data.muted.track, true);
  assert.ok(Buffer.from(muted.body.data.content, "base64").includes("ANMF"));

  const mixed = await post().field("mode", "animated").field("seconds", "3").field("fps", "10")
    .field("muteVideo", "false").field("muteTrack", "false")
    .attach("files", clip).attach("track", wav);
  assert.equal(mixed.status, 200, mixed.body.error?.message);
  assert.equal(mixed.body.data.audioStatus, "included");
  assert.equal(mixed.body.data.audioSource, "mix");

  const trackOnly = await post().field("mode", "animated").field("seconds", "3").field("fps", "10")
    .field("muteVideo", "true").field("muteTrack", "false")
    .attach("files", clip).attach("track", wav);
  assert.equal(trackOnly.status, 200, trackOnly.body.error?.message);
  assert.equal(trackOnly.body.data.audioSource, "track");

  const videoOnly = await post().field("mode", "animated").field("seconds", "3").field("fps", "10")
    .field("muteVideo", "false").field("muteTrack", "true")
    .attach("files", clip).attach("track", wav);
  assert.equal(videoOnly.status, 200, videoOnly.body.error?.message);
  assert.equal(videoOnly.body.data.audioSource, "video");

  const soundFromTrack = await post().field("mode", "sound").field("seconds", "3")
    .field("muteVideo", "true").attach("files", clip).attach("track", wav);
  assert.equal(soundFromTrack.status, 200, soundFromTrack.body.error?.message);
  assert.equal(soundFromTrack.body.data.audioStatus, "included");
  assert.equal(soundFromTrack.body.data.audioSource, "track");
  assert.ok(Buffer.from(soundFromTrack.body.data.content, "base64").includes("OpusHead"));

  const tooLong = await post().field("mode", "animated").field("seconds", "10")
    .field("itemSeconds", "[6,6]").attach("files", png1).attach("files", png2);
  assert.equal(tooLong.status, 422);

  let tooMany = post().field("mode", "animated").field("seconds", "4");
  for (let index = 0; index < 9; index += 1) tooMany = tooMany.attach("files", png1);
  assert.equal((await tooMany).status, 413);
});

test("real FFmpeg/FFprobe conversions, cancellation, timeout and HTTP download", async (context) => {
  if (!await serverFFmpegEngine.isAvailable() || !await isFfprobeAvailable()) {
    context.skip("FFmpeg and FFprobe are required for real integration fixtures.");
    return;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "velyxora-ffmpeg-"));
  const file = (name: string) => path.join(dir, name);
  const wav = file("tone.wav"), mp3 = file("tone.mp3"), wav2 = file("roundtrip.wav");
  const video = file("video.mp4"), videoMp3 = file("video.mp3"), trim = file("trim.mp4");
  const mute = file("mute.mp4"), speed = file("speed.mp4"), compressed = file("compressed.mp4");
  const gif = file("video.gif"), normalized = file("normalized.mp3");
  const webm = file("video.webm");
  try {
    await run(ENV.FFMPEG_PATH, ["-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=5", "-c:a", "pcm_s16le", wav]);
    await run(ENV.FFMPEG_PATH, ["-y", "-f", "lavfi", "-i", "testsrc2=size=320x240:rate=24:duration=5", "-f", "lavfi", "-i", "sine=frequency=660:duration=5", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", video]);

    await serverFFmpegEngine.convert(wav, mp3, { targetFormat: "mp3", bitrate: "128k" });
    let probe = await probeMedia(mp3);
    assert.match(probe.format, /mp3/);
    assert.equal(probe.streams.some((s) => s.codecType === "audio" && s.codecName === "mp3"), true);

    await serverFFmpegEngine.convert(mp3, wav2, { targetFormat: "wav" });
    probe = await probeMedia(wav2);
    assert.match(probe.format, /wav/);
    assert.equal(probe.streams.some((s) => s.codecName === "pcm_s16le"), true);

    await serverFFmpegEngine.convert(video, videoMp3, { targetFormat: "mp3", bitrate: "192k" });
    probe = await probeMedia(videoMp3);
    assert.match(probe.format, /mp3/);
    assert.equal(probe.streams.some((s) => s.codecName === "mp3"), true);

    await serverFFmpegEngine.convert(video, trim, { targetFormat: "mp4", trimStart: 1, trimEnd: 3 });
    probe = await probeMedia(trim);
    assert.ok(probe.duration! >= 1.8 && probe.duration! <= 2.3);

    await serverFFmpegEngine.convert(video, mute, { targetFormat: "mp4", muteAudio: true });
    assert.equal((await probeMedia(mute)).streams.some((s) => s.codecType === "audio"), false);

    await serverFFmpegEngine.convert(video, speed, { targetFormat: "mp4", speedMultiplier: 2 });
    probe = await probeMedia(speed);
    assert.ok(probe.duration! >= 2.3 && probe.duration! <= 2.8);

    await serverFFmpegEngine.convert(video, compressed, { targetFormat: "mp4", quality: 70 });
    assert.equal((await probeMedia(compressed)).streams.some((s) => s.codecName === "h264"), true);

    await serverFFmpegEngine.convert(video, gif, { targetFormat: "gif" });
    probe = await probeMedia(gif);
    assert.match(probe.format, /gif/);
    assert.equal(probe.streams[0]?.width, 320);

    await serverFFmpegEngine.convert(wav, normalized, { targetFormat: "mp3", normalizeAudio: true });
    assert.ok((await probeMedia(normalized)).streams.length > 0);
    await serverFFmpegEngine.convert(video, webm, { targetFormat: "webm" });

    const controller = new AbortController();
    const cancelled = file("cancelled.mp4");
    const pending = serverFFmpegEngine.convert(video, cancelled, { targetFormat: "mp4" }, undefined, controller.signal);
    controller.abort();
    await assert.rejects(pending, /FFMPEG_CANCELLED/);
    assert.equal(fs.existsSync(cancelled), false);

    const oldTimeout = ENV.FFMPEG_TIMEOUT_MS;
    ENV.FFMPEG_TIMEOUT_MS = 1;
    const timedOut = file("timeout.mp4");
    try {
      await assert.rejects(serverFFmpegEngine.convert(video, timedOut, { targetFormat: "mp4" }), /FFMPEG_TIMEOUT/);
      assert.equal(fs.existsSync(timedOut), false);
    } finally { ENV.FFMPEG_TIMEOUT_MS = oldTimeout; }

    assert.equal((await e2eConvert(video, "video.mp4", "video/mp4", "video-to-mp3", "mp3", { bitrate: "192k" }, /audio\/mpeg/)).streams.some((s) => s.codecName === "mp3"), true);
    assert.equal((await e2eConvert(video, "video.mp4", "video/mp4", "video-to-wav", "wav", {}, /audio\/wav/)).streams.some((s) => s.codecName === "pcm_s16le"), true);
    assert.equal((await e2eConvert(wav, "tone.wav", "audio/wav", "wav-to-mp3", "mp3", { bitrate: "128k" }, /audio\/mpeg/)).streams.some((s) => s.codecName === "mp3"), true);
    assert.equal((await e2eConvert(mp3, "tone.mp3", "audio/mpeg", "mp3-to-wav", "wav", {}, /audio\/wav/)).streams.some((s) => s.codecName === "pcm_s16le"), true);
    assert.equal((await e2eConvert(video, "video.mp4", "video/mp4", "video-compressor", "mp4", { quality: 70 }, /video\/mp4/)).streams.some((s) => s.codecName === "h264"), true);
    assert.ok((await e2eConvert(video, "video.mp4", "video/mp4", "video-trimmer", "mp4", { trimStart: 1, trimEnd: 3 }, /video\/mp4/)).duration! < 2.3);
    assert.equal((await e2eConvert(video, "video.mp4", "video/mp4", "video-mute", "mp4", { muteAudio: true }, /video\/mp4/)).streams.some((s) => s.codecType === "audio"), false);
    assert.ok((await e2eConvert(video, "video.mp4", "video/mp4", "video-speed", "mp4", { speedMultiplier: 2 }, /video\/mp4/)).duration! < 2.8);
    assert.match((await e2eConvert(video, "recording final.v2.mp4", "video/mp4", "video-to-gif", "gif", { gifWidth: 320, fps: 15 }, /image\/gif/)).format, /gif/);
    assert.equal((await e2eConvert(wav, "tone.wav", "audio/wav", "audio-bitrate", "mp3", { bitrate: "96k" }, /audio\/mpeg/)).streams.some((s) => s.codecName === "mp3"), true);
    assert.equal((await e2eConvert(wav, "tone.wav", "audio/wav", "audio-normalize", "mp3", { bitrate: "192k", normalizeAudio: true }, /audio\/mpeg/)).streams.some((s) => s.codecName === "mp3"), true);
    const resizedProbe = await e2eConvert(video, "video.mp4", "video/mp4", "video-resize", "mp4", { resolution: "854x480" }, /video\/mp4/);
    assert.equal(resizedProbe.streams.find((s) => s.codecType === "video")?.width, 854);
    assert.match((await e2eConvert(video, "video.mp4", "video/mp4", "mp4-to-webm", "webm", {}, /video\/webm/)).format, /webm/);
    assert.match((await e2eConvert(webm, "video.webm", "video/webm", "webm-to-mp4", "mp4", {}, /video\/mp4/)).format, /mp4/);

    const cancelUpload = await request(backendApp).post("/api/uploads?toolId=video-compressor").attach("file", video, { filename: "cancel-video.mp4", contentType: "video/mp4" });
    const cancelFileId = cancelUpload.body.data.fileId;
    const cancelStarted = await request(backendApp).post("/api/conversions").send({ fileId: cancelFileId, toolId: "video-compressor", targetFormat: "mp4", options: { quality: 100 } });
    const cancelledResponse = await request(backendApp).delete(`/api/conversions/${cancelStarted.body.data.id}`);
    assert.equal(cancelledResponse.status, 200);
    await new Promise((resolve) => setTimeout(resolve, 150));
    const cancelledJob = (await request(backendApp).get(`/api/jobs/${cancelStarted.body.data.id}`)).body.data;
    assert.equal(cancelledJob.status, "CANCELLED");
    assert.equal(cancelledJob.output, undefined);
    assert.equal(fs.existsSync(path.join(ENV.STORAGE_DIR, `converted-${cancelStarted.body.data.id}-cancel-video.mp4`)), false);
    storageService.deleteFile(cancelFileId);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
