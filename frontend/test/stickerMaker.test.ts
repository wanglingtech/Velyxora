import JSZip from 'jszip';
import { stickerZip } from '../src/services/stickerPack';

test('ZIP de stickers: conserva portada, animación y pista separada en el manifiesto', async () => {
  const image = new Blob(['frame']), sound = new Blob(['audio']);
  const archive = await stickerZip([{image,animated:false},{image,animated:true,sound}],new Blob(['icon']),'Prueba');
  const zip = await JSZip.loadAsync(await archive.arrayBuffer());
  const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'));
  assert.equal(await zip.file(manifest.icon)!.async('string'),'icon');
  assert.equal(manifest.stickers[0].sound,null);
  assert.ok(manifest.stickers[1].animated);
  assert.equal(await zip.file(manifest.stickers[1].sound)!.async('string'),'audio');
  assert.equal(await zip.file(manifest.stickers[1].image)!.async('string'),'frame');
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  buildStickerCompositionForm,
  detectStickerSequenceKind,
  moveSequenceItem,
  sequenceManifest,
  STICKER_SEQUENCE_LIMITS,
  totalSequenceSeconds,
  validateStickerComposition,
  type StickerSequenceItem,
} from "../src/services/stickerSequence";
import {
  DEFAULT_STICKER_EDIT,
  generateSticker,
  renderStickerCanvas,
  STICKER_FILENAME,
  STICKER_LIMITS,
  stickerDrawRect,
  validateAndDecodeStickerImage,
} from "../src/services/stickerMakerService";
import { shareResult } from "../src/services/shareService";

const signatures: Record<string, number[]> = {
  "image/png": [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0],
  "image/jpeg": [255, 216, 255, 224, 0, 0, 0, 0, 0, 0, 0, 0],
  "image/webp": [82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80],
};
const file = (type: string, name = "input") => new File([new Uint8Array(signatures[type] || [1, 2, 3])], name, { type });
const decode = async () => ({ source: {} as CanvasImageSource, width: 1200, height: 800 });

function canvasWithSizes(sizes: number[]) {
  const calls: { clear: number; draw: unknown[][]; qualities: number[] } = { clear: 0, draw: [], qualities: [] };
  const context = {
    clearRect: () => { calls.clear += 1; },
    drawImage: (...args: unknown[]) => { calls.draw.push(args); },
    imageSmoothingEnabled: false,
    imageSmoothingQuality: "low",
  };
  let index = 0;
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => context,
    toBlob: (callback: (blob: Blob | null) => void, type: string, quality: number) => {
      calls.qualities.push(quality);
      callback(new Blob([new Uint8Array(sizes[Math.min(index++, sizes.length - 1)])], { type }));
    },
  } as unknown as HTMLCanvasElement;
  return { canvas, calls };
}

test("acepta PNG, JPEG y WebP auténticos y decodificables", async () => {
  for (const type of Object.keys(signatures)) {
    const image = await validateAndDecodeStickerImage(file(type, `imagen.${type.split("/")[1]}`), decode);
    assert.deepEqual([image.width, image.height], [1200, 800]);
  }
});

test("rechaza MIME ajeno, firma falsa y archivo corrupto", async () => {
  await assert.rejects(validateAndDecodeStickerImage(new File(["html"], "x.html", { type: "text/html" }), decode), /MIME_UNSUPPORTED/);
  await assert.rejects(validateAndDecodeStickerImage(new File(["fake"], "x.png", { type: "image/png" }), decode), /SIGNATURE_INVALID/);
  await assert.rejects(validateAndDecodeStickerImage(file("image/png"), async () => { throw new Error("decode"); }), /IMAGE_CORRUPT/);
});

test("aplica límites de bytes, dimensiones y píxeles", async () => {
  const oversized = new File([new Uint8Array(STICKER_LIMITS.maxInputBytes + 1)], "huge.png", { type: "image/png" });
  await assert.rejects(validateAndDecodeStickerImage(oversized, decode), /INPUT_TOO_LARGE/);
  await assert.rejects(validateAndDecodeStickerImage(file("image/png"), async () => ({ source: {} as CanvasImageSource, width: 9000, height: 100 })), /DIMENSIONS_TOO_LARGE/);
  await assert.rejects(validateAndDecodeStickerImage(file("image/png"), async () => ({ source: {} as CanvasImageSource, width: 7000, height: 7000 })), /DIMENSIONS_TOO_LARGE/);
});

test("crop cuadrado responde a zoom, posición y reset", () => {
  assert.deepEqual(stickerDrawRect(1024, 512, DEFAULT_STICKER_EDIT), { x: -256, y: 0, width: 1024, height: 512 });
  const changed = stickerDrawRect(1024, 512, { zoom: 2, offsetX: 30, offsetY: -20 });
  assert.deepEqual(changed, { x: -738, y: -276, width: 2048, height: 1024 });
  assert.equal(DEFAULT_STICKER_EDIT.zoom, 1);
  assert.equal(DEFAULT_STICKER_EDIT.offsetX, 0);
});

test("renderiza sobre transparencia sin pintar un fondo opaco", () => {
  const { canvas, calls } = canvasWithSizes([1000]);
  renderStickerCanvas(canvas, { source: {} as CanvasImageSource, width: 800, height: 1200 }, DEFAULT_STICKER_EDIT);
  assert.equal(canvas.width, 512); assert.equal(canvas.height, 512);
  assert.equal(calls.clear, 1); assert.equal(calls.draw.length, 1);
  assert.equal("fillRect" in (canvas.getContext("2d") as object), false);
});

test("genera File WebP 512×512 y comprime hasta <=100 KB cuando es alcanzable", async () => {
  const { canvas, calls } = canvasWithSizes([180_000, 130_000, 90_000]);
  const result = await generateSticker({ source: {} as CanvasImageSource, width: 800, height: 600 }, DEFAULT_STICKER_EDIT, () => canvas);
  assert.equal(result.compatible, true); assert.equal(result.blob.type, "image/webp");
  assert.equal(result.file.type, "image/webp"); assert.equal(result.file.name, STICKER_FILENAME);
  assert.deepEqual([result.width, result.height, result.attempts], [512, 512, 3]);
  assert.deepEqual(calls.qualities, [0.92, 0.82, 0.72]);
});

test("se detiene en calidad mínima y marca fuera de objetivo cuando no llega a 100 KB", async () => {
  const { canvas, calls } = canvasWithSizes([150_000]);
  const result = await generateSticker({ source: {} as CanvasImageSource, width: 500, height: 500 }, DEFAULT_STICKER_EDIT, () => canvas);
  assert.equal(result.compatible, false);
  assert.equal(result.attempts, STICKER_LIMITS.qualities.length);
  assert.equal(calls.qualities.at(-1), STICKER_LIMITS.qualities.at(-1));
});

test("integra el File con Share Layer y respeta canShare", async () => {
  const { canvas } = canvasWithSizes([80_000]);
  const result = await generateSticker({ source: {} as CanvasImageSource, width: 500, height: 500 }, DEFAULT_STICKER_EDIT, () => canvas);
  let shared: ShareData | undefined;
  const outcome = await shareResult({ kind: "file", getFile: async () => result.file, download: () => assert.fail("no fallback") }, {
    canShare: (data) => data.files?.[0]?.name === STICKER_FILENAME,
    share: async (data) => { shared = data; },
  });
  assert.deepEqual(outcome, { status: "shared" });
  assert.equal(shared?.files?.[0]?.type, "image/webp");
});

test("Share Layer conserva descarga como fallback", async () => {
  let downloads = 0;
  const outcome = await shareResult({ kind: "file", getFile: async () => assert.fail("no debe crear File"), download: () => { downloads += 1; } }, {});
  assert.deepEqual(outcome, { status: "fallback", action: "download" });
  assert.equal(downloads, 1);
});

test("el servicio local no realiza llamadas backend ni consume créditos", async () => {
  const originalFetch = globalThis.fetch;
  let fetches = 0;
  globalThis.fetch = async () => { fetches += 1; throw new Error("unexpected fetch"); };
  try {
    const image = await validateAndDecodeStickerImage(file("image/webp"), decode);
    const { canvas } = canvasWithSizes([50_000]);
    await generateSticker(image, DEFAULT_STICKER_EDIT, () => canvas);
    assert.equal(fetches, 0);
  } finally { globalThis.fetch = originalFetch; }
});

const sequenceFile = (name: string, type: string, size = 120) =>
  new File([new Uint8Array(size)], name, { type });
const sequenceItem = (name: string, type: string, seconds = 2): StickerSequenceItem => {
  const file = sequenceFile(name, type);
  const kind = detectStickerSequenceKind(file)!;
  return { id: name, file, kind, seconds };
};

test("fase 6.1: detecta formatos, reordena y suma duraciones de la secuencia", () => {
  assert.equal(detectStickerSequenceKind(sequenceFile("a.png", "image/png")), "image");
  assert.equal(detectStickerSequenceKind(sequenceFile("a.gif", "")), "gif");
  assert.equal(detectStickerSequenceKind(sequenceFile("clip.webm", "")), "video");
  assert.equal(detectStickerSequenceKind(sequenceFile("voz.mp3", "")), "audio");
  assert.equal(detectStickerSequenceKind(sequenceFile("nota.txt", "text/plain")), null);
  const first = sequenceItem("uno.png", "image/png", 1.5);
  const second = sequenceItem("dos.png", "image/png", 2);
  assert.equal(totalSequenceSeconds([first, second]), 3.5);
  const moved = moveSequenceItem([first, second], 0, 1);
  assert.deepEqual(moved.map((item) => item.file.name), ["dos.png", "uno.png"]);
  assert.deepEqual(moveSequenceItem([first, second], 0, -1).map((item) => item.file.name), ["uno.png", "dos.png"]);
  assert.deepEqual(moveSequenceItem([first, second], 1, 1).map((item) => item.file.name), ["uno.png", "dos.png"]);
});

test("fase 6.1: valida límites por elemento y del conjunto antes de enviar", () => {
  const image = sequenceItem("foto.png", "image/png", 2);
  const track = sequenceFile("pista.mp3", "audio/mpeg");
  assert.equal(validateStickerComposition({ mode: "animated", items: [image] }), null);
  assert.match(validateStickerComposition({ mode: "animated", items: [] }) ?? "", /al menos una imagen/);
  assert.match(validateStickerComposition({ mode: "sound", items: [] }) ?? "", /pista de audio/);
  assert.match(validateStickerComposition({ mode: "animated", items: [sequenceItem("a.mp3", "audio/mpeg")] }) ?? "", /pista opcional/);
  assert.match(validateStickerComposition({ mode: "animated", items: [{ ...image, seconds: 6 }, { ...image, seconds: 5 }] }) ?? "", /10 s/);
  assert.match(validateStickerComposition({ mode: "animated", items: [{ ...image, seconds: 0.1 }] }) ?? "", /0.2 y 10/);
  const many = Array.from({ length: STICKER_SEQUENCE_LIMITS.maxItems + 1 }, (_, index) => ({ ...image, id: `x${index}` }));
  assert.match(validateStickerComposition({ mode: "animated", items: many }) ?? "", /máximo 8/);
  assert.equal(validateStickerComposition({ mode: "sound", items: [image], track }), null);
  assert.match(validateStickerComposition({ mode: "sound", items: [image] }) ?? "", /Solo las imágenes no tienen sonido/);
  assert.match(validateStickerComposition({ mode: "sound", items: [], track: sequenceFile("x.png", "image/png") }) ?? "", /La pista debe ser un audio/);
  assert.match(validateStickerComposition({ mode: "animated", items: [{ ...image, file: sequenceFile("x.png", "image/png", STICKER_SEQUENCE_LIMITS.maxFileBytes + 1) }] }) ?? "", /25 MB/);
});

test("fase 6.1: construye el FormData ordenado con pista, duraciones y silencios", () => {
  const first = sequenceItem("uno.png", "image/png", 1.25);
  const second = sequenceItem("dos.jpg", "image/jpeg", 2.5);
  const video = sequenceItem("clip.mp4", "video/mp4", 3);
  const track = sequenceFile("voz.mp3", "audio/mpeg");
  const form = buildStickerCompositionForm({
    mode: "animated",
    items: [first, second, video],
    track,
    fps: 12,
    fit: "cover",
    loop: "once",
    muteVideo: true,
    muteTrack: false,
  });
  assert.equal(form.get("mode"), "animated");
  assert.equal(form.get("start"), "0");
  assert.equal(form.get("seconds"), "6.75");
  assert.equal(form.get("fps"), "12");
  assert.equal(form.get("fit"), "cover");
  assert.equal(form.get("loop"), "once");
  assert.equal(form.get("muteVideo"), "true");
  assert.equal(form.get("muteTrack"), "false");
  assert.equal(form.get("itemSeconds"), "[1.25,2.5,3]");
  assert.deepEqual(form.getAll("files").map((entry) => (entry as File).name), ["uno.png", "dos.jpg", "clip.mp4"]);
  assert.equal((form.get("track") as File).name, "voz.mp3");
  const manifest = sequenceManifest([first, second, video], track);
  assert.deepEqual(manifest.map((entry) => `${entry.order}:${entry.name}:${entry.role}`), [
    "1:uno.png:media", "2:dos.jpg:media", "3:clip.mp4:media", "4:voz.mp3:track",
  ]);
});

test("fase 6.1: el ZIP conserva orden, pista elegida y estado de audio silenciado", async () => {
  const image = new Blob(["webp"]), audio = new Blob(["opus"]);
  const sequence: Parameters<typeof stickerZip>[0][number]["sequence"] = [
    { order: 1, name: "uno.png", kind: "image", seconds: 1.5, role: "media" },
    { order: 2, name: "clip.mp4", kind: "video", seconds: 2, role: "media" },
    { order: 3, name: "voz.mp3", kind: "track", seconds: 0, role: "track" },
  ];
  const archive = await stickerZip([
    {
      image,
      animated: true,
      sound: audio,
      sequence,
      audio: { source: "mix", mutedVideo: false, mutedTrack: true, seconds: 3.5, trackName: "voz.mp3" },
    },
    {
      image,
      animated: true,
      audio: { source: "none", mutedVideo: true, mutedTrack: true },
      silenced: true,
      sequence: sequence.slice(0, 2),
    },
  ], new Blob(["icon"]), "Secuencia");
  const zip = await JSZip.loadAsync(await archive.arrayBuffer());
  const manifest = JSON.parse(await zip.file("manifest.json")!.async("string"));
  assert.equal(manifest.stickers[0].sequence.length, 3);
  assert.equal(manifest.stickers[0].sequence[1].name, "clip.mp4");
  assert.equal(manifest.stickers[0].audio.source, "mix");
  assert.equal(manifest.stickers[0].audio.selectedTrack, "voz.mp3");
  assert.equal(manifest.stickers[0].audio.mutedSources.track, true);
  assert.equal(manifest.stickers[0].audio.included, true);
  assert.match(manifest.stickers[0].audio.note, /Ogg separado/);
  assert.equal(manifest.stickers[1].sound, null);
  assert.equal(manifest.stickers[1].audio.silenced, true);
  assert.equal(manifest.stickers[1].audio.included, false);
  assert.match(manifest.stickers[1].audio.note, /silencio|silenciaron/);
  assert.match(await zip.file("LEEME.txt")!.async("string"), /no se reproduce dentro del WebP/);
  assert.equal(await zip.file("sticker-1.ogg")!.async("string"), "opus");
  assert.equal(await zip.file("sticker-2.webp")!.async("string"), "webp");
});
