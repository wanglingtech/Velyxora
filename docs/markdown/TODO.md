# VELYXORA — Actionable Roadmap & Engineering Next Steps

## Prioridades actuales

- [x] Fases 8–9.1: Redes, Periféricos, Web Studio, comprobaciones de publicación e informes de salud.
- [x] Fase 6.1: stickers con varias imágenes o vídeos, pista de audio combinada y silencio selectivo. Ver [alcance](ROADMAP.md#mejora-completada--stickers-de-whatsapp-fase-61--).
- [x] Fase 11: Editor SVG aislado con validación, transparencia, zoom y exportación SVG/PNG.
- [ ] Validar BLE con dispositivos físicos, WebRTC entre equipos de redes domésticas y contadores de discos SATA/NVMe/USB.
- [ ] Fase 10: Digitalización y Bridge con permisos revocables.
- [x] Fase 12: diagrama relacional desde SQL con exportación local y diagnóstico por línea.
- [x] Fase 13: editor UML con 14 tipos y previsualización.
- [x] Fase 14: CV con vista paginada e imágenes de proyecto.
- [ ] Revisar fallos locales de `ytdlp.test.ts` por restricciones temporales del proveedor.
- [ ] Fase 15: matriz final de plataformas y documentación; después Oracle Cloud.
- [ ] Producción: la API de Railway responde `404 Application not found`; el frontend sigue solo en Vercel. Migrar a Oracle tras las fases 10-15 sin debilitar CORS, CSRF, CSP ni cookies. Ver [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md).
- [ ] Hardware real: SMART/NVMe/SATA/USB, escáneres, impresoras y Bluetooth BLE. Ver [HARDWARE.md](HARDWARE.md#validación-física-pendiente-post-fases).

[Objetivos por fase](ROADMAP.md) · [Estado del catálogo](IMPLEMENTATION_STATUS.md)

## Fase 1A — Share Layer

- [x] Contrato reutilizable para archivo, texto y URL pública.
- [x] Web Share con `navigator.canShare({ files })` para archivos.
- [x] Fallbacks de descarga, copiar texto y copiar enlace público.
- [x] Cancelación voluntaria diferenciada de fallos reales.
- [x] Integración inicial en `JobProgressView` sin cambiar motores.
- [ ] Integrar gradualmente runners con resultados propios después de revisión manual.
- [ ] Fases futuras: TTS/STT y WhatsApp Business/Cloud API; no forman parte de 1A–1C.

## Fase 1B — WhatsApp Click-to-Chat de pagos (HISTÓRICO / RETIRADO)

> El modelo de pagos fue retirado (`prisma/migrations/20260926000100_retire_commercial_models`).
> Esta fase se conserva como registro histórico; no describe comportamiento actual.

- [x] Configuración backend independiente `WHATSAPP_ADMIN_PHONE_E164`, validada como E.164. (variable retirada)
- [x] Mensajes mínimos construidos desde la cuenta y `PaymentOrder` propios devueltos por backend.
- [x] Consulta en `PENDING_PAYMENT` y contacto para revisión en `PENDING_REVIEW`; estados terminales sin acción.
- [x] Enlace `wa.me` codificado, iniciado y enviado únicamente por decisión del usuario.
- [x] Sin Cloud API, bot, cambios DB, créditos o activación de planes.
- [ ] TTS/STT y automatización WhatsApp permanecen fuera de alcance.

## Fase 1C — Sticker Maker

- [x] Herramienta pública `sticker-maker` separada de `image-cropper`, que continúa oculta.
- [x] Validación PNG/JPEG/WebP por MIME, firma, decodificación y límites de memoria.
- [x] Editor local 1:1 con paneo Pointer Events, zoom y restablecimiento.
- [x] WebP estático 512×512 con estrategia acotada hacia ≤100 KB y estado oversize explícito.
- [x] Descarga, Share Layer con fallback e historial de metadata a 0 créditos.
- [ ] Futuro evaluable: borde de silueta, background removal y stickers animados; no implementados en este MVP.

## Fase SaaS beta (HISTÓRICO / MODELO RETIRADO)

> Planes, créditos, ledger, reservas y Yape manual fueron retirados. VELYXORA
> es gratuito y la protección runtime es técnica. Los elementos comerciales se
> conservan solo como registro histórico.

- [x] Schema Prisma y migración PostgreSQL.
- [x] Auth por sesión, roles, CSRF, rate limit y seed administrativo.
- [x] Planes, ledger, reserva/consumo/reembolso y ADMIN_TEST. (RETIRADO)
- [x] Yape manual, revisión idempotente y allowlist de providers. (RETIRADO)
- [ ] Aplicar migración y ejecutar E2E DB: falta `DATABASE_URL` en este entorno.
- [ ] Recuperación de contraseña: `REQUIRES_EXTERNAL_PROVIDER`.
- [ ] `ApiHistoryRepository` y migración consentida de metadata.
- [ ] Revisión legal profesional: `LEGAL_REVIEW_REQUIRED`.
- [ ] Gateway/webhooks: no aplicable; el modelo de pagos fue retirado.

## Pendientes de la fase LibreOffice + UX

- [x] Validar DOCX → PDF con LibreOffice real y comprobar estructura PDF.
- [x] Aislar perfil de LibreOffice por job e integrar AbortSignal, timeout y cleanup.
- [x] Registrar estados terminales reales en un repositorio de historial local versionado.
- [x] Hacer funcionales `saveHistory`, confirmación y reducción de movimiento.
- [x] Añadir fixtures automatizados XLSX y PPTX y ejecutar upload → job → conversión → descarga real.
- [ ] Implementar runners reales para las definiciones internas marcadas `public: false` antes de publicarlas.
- [ ] Migrar a `ApiHistoryRepository` cuando existan autenticación y base de datos.
- [ ] Completar una pasada manual/controlada en todos los breakpoints y rutas legales.

## FFmpeg closure

- [x] Expose existing FFmpeg capabilities as public video/audio tools with typed controls.
- [x] Add per-tool real HTTP integration coverage with FFprobe and attachment validation.
- [x] Validate option allowlists and reject arbitrary source paths/FFmpeg arguments.
- [x] Show real output MIME, size, duration and dimensions when available.
- [ ] Complete the human UI checklist in `IMPLEMENTATION_STATUS.md` using a controllable browser.
- [ ] Audio merge remains intentionally unimplemented pending an ordered multi-input job contract.

This file details concrete, granular engineering steps required to continue development outside Google AI Studio (e.g. in VS Code or production cloud environments).

---

## Completed in Phase 1

- [x] Implement real client PDF generation and tests for text, images and invalid image formats.
- [x] Unify root typecheck, lint and test scripts.
- [x] Add deterministic API tests without requiring a process on port 3000.
- [x] Add IPv6 SSRF coverage for loopback, ULA, link-local and IPv4-mapped IPv6.
- [x] Connect frontend media analysis to `POST /api/media/analyze`; direct extraction remains intentionally unavailable.

## Completed in Phase 2A

- [x] Load the single root Vite configuration in the unified development middleware.
- [x] Restore Tailwind v4 utility generation for `frontend/src` in dev and production.
- [x] Remove the global `fetch` monkeypatch from `frontend/index.html`.
- [x] Verify the UI at 320, 375, 390, 414, 768, 1024, 1280, 1440 and 1920 pixels without horizontal overflow.
- [x] Remove external font requests that were failing in the browser environment.
- [x] Fix duplicate mobile header actions causing narrow viewport overflow.
- [x] Add PATH-based FFmpeg/FFprobe configuration and typed `probeMedia` helper.
- [x] Add explicit FFmpeg integration prerequisite reporting; conversion fixtures remain skipped when host binaries are absent.
- [x] Fix the `qs` audit finding with a compatible npm override.

## Completed in Phase 2B — real result delivery

- [x] Use one absolute frontend API origin (`VITE_API_URL=http://localhost:3000`); API paths are centralized in `apiClient` and no Vite proxy is used.
- [x] Route media analysis to the backend and distinguish validation, provider and offline failures.
- [x] Add central Blob, URL and backend-file download handling with Object URL cleanup.
- [x] Add `fileId` to completed backend job output and exact-id download resolution with MIME, length and attachment headers.
- [x] Connect server tools to upload → conversion → bounded polling → download, with cancellation request support.
- [x] Stop advertising a browser-produced WAV as MP3; real MP3 now requires the FFmpeg backend.
- [x] Hide media stream download actions when no real provider/extractor URL exists.

### Remaining after Phase 2B

- [ ] Wire AbortSignal through the conversion worker so cancellation terminates an already-running FFmpeg child process.
- [ ] Add per-file batch retry/remove controls; current implemented image batch produces one real ZIP.
- [ ] Install no external engines automatically. LibreOffice and yt-dlp features remain external-engine-required.

### Phase 2A findings

- React Router is not installed or used by the current source, so the reported v7 future-flag warnings do not originate in VELYXORA.
- `M_ID` is absent from source, generated bundles and installed dependencies; it is classified as `UNKNOWN/external` and no runtime suppression was added.
- Google Fonts requests were removed because the browser environment returned failed font requests; CSS fallbacks remain active.

## 1. Host Binary Dependencies & Environment Setup

- [ ] **Install LibreOffice Headless on Host Server**:
  ```bash
  sudo apt-get update && sudo apt-get install -y libreoffice-writer libreoffice-calc libreoffice-impress
  ```
- [ ] **Verify LibreOffice Execution**:
      Test that `soffice --version` returns zero exit status in the execution environment.
- [ ] **Optional yt-dlp Extractor Installation**:
  ```bash
  sudo wget https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -O /usr/local/bin/yt-dlp
  sudo chmod a+rx /usr/local/bin/yt-dlp
  ```
- [ ] **Configure Environment Secrets**:
      Copy `backend/.env.example` to `backend/.env` and update `FFMPEG_PATH=/usr/bin/ffmpeg` and `LIBREOFFICE_PATH=/usr/bin/soffice`.

---

## 2. ServerFFmpegEngine Enhancements

- [x] **Spawn `/usr/bin/ffmpeg` with isolated child_process** (Completed).
- [x] **Parse timestamp progress from stderr** (Completed).
- [x] **Add AbortController / child_process.kill(SIGTERM) signal to cancel running jobs**:
      Update `ServerFFmpegEngine.convert()` to accept an `AbortSignal`, invoking `proc.kill('SIGTERM')` on cancellation.
- [ ] **Add Video Watermark Filter Graph**:
      Append `-filter_complex "drawtext=text='VELYXORA':x=10:y=H-th-10:fontsize=24:fontcolor=white@0.8"` when `options.watermarkText` is supplied.
- [x] **Add Video Speed Filter**:
      When `options.speedMultiplier` is supplied, append `-filter_complex "[0:v]setpts=0.5*PTS[v];[0:a]atempo=2.0[a]" -map "[v]" -map "[a]"`.

---

## 3. Production Queue & Scale (BullMQ + Redis)

- [x] **Implement BullMQ-compatible in-memory queue interface** (Completed in `backend/src/jobs/InMemoryQueue.ts`).
- [ ] **Swap InMemoryQueue with BullMQ**:
  1. Run `npm install bullmq ioredis` in `backend/`.
  2. Instantiate `new Queue('conversions', { connection: { host: process.env.REDIS_HOST, port: 6379 } })`.
  3. Instantiate `new Worker('conversions', async (job) => { ... })`.

---

## 4. Object Storage Migration (StorageProvider)

- [x] **Implement local filesystem ephemeral storage with TTL** (Completed in `backend/src/services/storageService.ts`).
- [ ] **Create IStorageProvider interface**:
  ```typescript
  export interface IStorageProvider {
    upload(key: string, filePath: string, mimeType: string): Promise<string>;
    getDownloadStream(key: string): Promise<NodeJS.ReadableStream>;
    delete(key: string): Promise<void>;
  }
  ```
- [ ] **Implement S3/GCS Storage Adapter**:
      Create `S3StorageProvider` using `@aws-sdk/client-s3` for multi-node deployments.

---

## 5. Automated Tests & Quality Assurance

- [ ] **Fixture-based SSRF and engine expansion**:
      Keep extending deterministic tests for edge-case URL parsing and host-engine availability.
- [ ] **Integration Test: ServerFFmpegEngine Audio Extraction**:
      Add sample 2-second fixture `fixtures/sample.mp4` and verify `ServerFFmpegEngine.convert('sample.mp4', 'output.mp3')` produces valid MP3 file > 1000 bytes.
- [ ] **Frontend Component Test: UniversalInput**:
      Verify drag-and-drop event emits correct file metadata and MIME detection.
# Seguimiento yt-dlp

- `EXTERNAL_DEPENDENCY`: configurar `YT_DLP_PATH` en cada entorno y ejecutar pruebas externas voluntarias con contenido público autorizado.
- `PARTIAL`: mantener fixtures/manual checks por proveedor sin cookies ni login; actualizar providers individualmente ante cambios externos.
