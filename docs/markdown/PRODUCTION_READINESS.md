# VELYXORA production runbook

Fase 13: comprobar el PNG del búho en la pestaña y la marca fija en la interfaz.
En `/tools/uml-studio`, verificar los 14 ejemplos, la edición y la descarga de fuente e imagen.

This repository is prepared for a Vercel frontend and a Docker-based Railway API. Nothing in this document performs a deployment or DNS mutation.

## Data boundary

PostgreSQL is the system of record for users, sessions, processing usage/history, complaints, suggestions, audit logs, denied identities, short links, provider circuit-breaker state and service status. Upload bytes, conversion outputs, in-memory jobs, and queue state are deliberately ephemeral. A restart can invalidate an active job or download, but must not remove business records. VELYXORA is free: there are no plans, credits or payment records.

The beta file flow is `upload -> processing -> result -> download -> TTL cleanup`. `TEMP_DIR` and `STORAGE_DIR` must point to disposable container paths. Object storage, Redis, BullMQ, separate workers, Kubernetes, and complex autoscaling are postponed until post-beta.

## Railway

1. Create the API service from this repository using `docker/Dockerfile`; add Railway PostgreSQL and expose its `DATABASE_URL` to the API.
2. Configure the production variables from `.env.example`. Railway supplies `PORT`; during the cross-site beta set `NODE_ENV=production`, `CORS_ORIGIN=https://velyxora.vercel.app`, `SESSION_COOKIE_SAME_SITE=none`, `TRUST_PROXY=true`, and a stable random `AUTH_PASSWORD_PEPPER`. After moving the frontend and API to `velyxora.com` subdomains, change the origin to `https://velyxora.com` and `SESSION_COOKIE_SAME_SITE=lax`.
3. Keep the pre-deploy command `npx prisma migrate deploy`, start command `node backend/dist/server.mjs`, and health path `/api/health` from `railway.json`.
4. Run `npm run db:seed` manually once if an initial admin is required. The seed is idempotent and does not rotate an existing admin password. Remove `INITIAL_ADMIN_PASSWORD` afterward.
5. Attach `api.velyxora.com` only after verification. Do not configure a persistent volume for temporary files.

## Vercel

1. Import the repository using its root, build command `npm run build:frontend`, and output directory `dist` (also encoded in `vercel.json`).
2. During beta set `VITE_API_URL=https://velyxora-production.up.railway.app/api` before building. After the custom-domain migration use `https://api.velyxora.com/api`. The SPA rewrite is provided by `vercel.json`.
3. Attach `velyxora.com`. Recommended canonical policy: redirect `www.velyxora.com` permanently to the apex. If `www` serves the SPA, add it to `CORS_ORIGIN`.

## Cloudflare DNS (manual, after services exist)

- Apex `velyxora.com`: use the exact Vercel DNS target shown for the project.
- `www`: configure the exact Vercel target and redirect permanently to the apex (recommended).
- `api`: CNAME to the exact Railway custom-domain target.
- Use Full (strict) TLS after both platforms issue certificates. Do not cache `/api/*` and do not redirect `api.velyxora.com`.

Provider targets can change, so copy the values displayed by Vercel and Railway rather than hardcoding example records.

## yt-dlp maintenance

The Docker image installs the official `yt-dlp` release pinned by `YT_DLP_VERSION` and `YT_DLP_SHA256` build arguments. The build verifies both checksum and reported version; runtime self-updates (`yt-dlp -U`) are intentionally disabled. When an extractor update is required, update the version and checksum together from the official release assets, rebuild the image, verify `/api/health` reports the expected `diagnostics.ytDlpVersion`, and test each affected allowlisted provider independently.

## Release checks

Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build:frontend`, `npm run build:backend`, `npx prisma validate`, `npx prisma generate`, `npx prisma migrate status`, and `git diff --check`. When Docker is available, build the image and test `/api/health` plus PostgreSQL, FFmpeg, FFprobe, LibreOffice, yt-dlp, media conversion, and Office conversion inside the container.

## Share Layer checks

Share no necesita variables de entorno, permisos backend ni cambios de despliegue. Debe validarse en HTTPS y en los navegadores/SO objetivo porque Web Share y el soporte de tipos de archivo varían. La revisión manual debe cubrir: share sheet disponible, `canShare` negativo, navegador sin Web Share, cancelación, fallback de descarga/copia y portapapeles bloqueado. VELYXORA no controla ni registra el destino elegido por el usuario y no publica directamente en redes sociales.

## Payment checks (historical)

> The commercial model was retired: there are no plans, credits, payment orders
> or WhatsApp payment-contact flows. This section is kept only as a historical
> reference and must not be run as part of current operations.

## Sticker Maker manual checks

- Desktop Chrome/Edge: cargar PNG, JPEG y WebP; probar imagen vertical, horizontal y cuadrada; arrastrar, cambiar zoom, restablecer, generar y descargar.
- Transparencia: verificar un PNG con alpha sobre el tablero del editor y en el WebP descargado.
- Compresión: confirmar 512×512, MIME WebP, tamaño mostrado y señalización honesta cuando supera 100 KB.
- Móvil: probar viewport estrecho, Pointer Events táctiles, scroll fuera del canvas, preview y Compartir cuando Web Share admite archivos.
- Share: probar `navigator.canShare` positivo y negativo; el negativo debe descargar. No es necesario enviar ni instalar el archivo en WhatsApp.

No requiere variables, backend ni despliegue especial. Los límites cliente son 15 MiB, 8192 px por lado y 40 MP. La compatibilidad WebP/Share depende del navegador objetivo; background removal, borde de silueta, animación y packs quedan fuera del MVP.

## SVG editor manual checks

- En `/tools/sql-to-diagram`, probar pantalla completa y salida, avisos
  navegables, tablas en móvil y descarga del esquema completo con zoom.
- En Sonido, comprobar foto + pista y secuencia + pista: WebP y Ogg/Opus
  separados. Solo vídeo o pista devuelve audio. Probar «Compartir en WhatsApp»
  con el selector del sistema y cancelar. Sin soporte se solicita la descarga
  y se intenta abrir `wa.me`; los adjuntos se añaden manualmente.
- Abrir `/tools/svg-editor` en escritorio y móvil; pegar un SVG válido y
  comprobar resaltado, validación XML con línea de error, borrador local y
  vista previa aislada sobre cuadrícula transparente.
- Probar zoom 25–400 %, fondos oscuro/claro, modos dividido/código/vista y
  pestañas móviles; exportar SVG y PNG x1/x2/x4 con transparencia.
- Cargar un SVG con `<script>`, `onload` y una URL externa: por defecto deben
  eliminarse y la vista debe avisar del riesgo. Activar solo con las casillas
  explícitas; comprobar que la vista sigue aislada y que la CSP bloquea
  conexiones. La exportación PNG nunca ejecuta scripts.
- Importar `.svg` (≤ 1 MiB), comprobar rechazo de archivos mayores o XML roto
  y que no se realiza ninguna petición de subida.

## Current production status (December 2026)

- The frontend is deployed alone on Vercel at `https://velyxora.vercel.app`.
- The legacy API host `https://velyxora-production.up.railway.app` answers
  `404 Application not found`. Consequently the SPA reports CORS/network
  failures, the bootstrap loader waits for its timeout and server-backed
  features (auth, history, admin, server-side conversions) stay unavailable.
- This is an infrastructure gap, not a frontend regression. Do not hide it with
  mock data, do not point `VITE_API_URL` at an unverified host and do not relax
  CSP/CORS to silence console errors.

## Oracle Cloud migration (after development phases 10-15)

The backend moves to Oracle Cloud only after the remaining product phases are
closed and validated. Until then, Railway stays documented as the previous
target and no production backend is configured.

### Target layout

| Piece | Choice |
|---|---|
| Compute | Oracle Cloud Always Free Ampere A1 (ARM) or a paid equivalent, Ubuntu 24.04 LTS |
| Runtime | Docker Compose: `api`, `postgres:16`, `caddy` |
| TLS | Caddy automatic certificates, or Cloudflare Full (strict) in front |
| DNS | `api.velyxora.com` -> Oracle public IP; apex/www stay on Vercel |
| Data | PostgreSQL volume only; `TEMP_DIR`/`STORAGE_DIR` remain ephemeral |
| Access | SSH restricted by IP; only 80/443 public; PostgreSQL never exposed |

### Migration steps

1. Provision the VM, create a non-root deploy user, enable the firewall and
   unattended security updates.
2. Create `postgres:16` with a strong password, a dedicated database and a
   volume; do not publish port 5432.
3. Build the API image from `docker/Dockerfile` and run migrations with
   `npx prisma migrate deploy` as a one-shot job.
4. Set production variables: `NODE_ENV=production`, `PORT`,
   `DATABASE_URL`, `CORS_ORIGIN`, `SESSION_COOKIE_SAME_SITE`,
   `TRUST_PROXY=true`, a stable random `AUTH_PASSWORD_PEPPER` and
   `MAX_UPLOAD_SIZE_MB`. `VITE_*` values are public by definition: never put
   secrets there.
5. Run `npm run db:seed` once if an initial admin is required, then remove
   `INITIAL_ADMIN_PASSWORD`.
6. Verify `/api/health`, auth, CSRF, rate limits, one server conversion and one
   media job directly against the Oracle IP with a hosts-file override.
7. Take a fresh `pg_dump`, restore it into a staging database and confirm the
   restore before touching DNS.
8. Switch `VITE_API_URL` to `https://api.velyxora.com/api`, rebuild the
   frontend, then move the `api` record. Keep Railway running for one rollback
   window.
9. Roll back by restoring the previous DNS target and the previous frontend
   deployment; never roll back by disabling TLS verification or CORS checks.

### Security invariants (must not be weakened)

- Exact CORS origins, never `*` together with credentials.
- HttpOnly, Secure cookies; `SameSite=None` only while the API and SPA are on
  different sites, then `SameSite=Lax` under `velyxora.com`.
- CSRF protection and differentiated rate limits stay enabled.
- CSP stays as defined in `frontend/vercel.json` and `backend/src/app.ts`;
  `frame.html` keeps `sandbox allow-scripts` without `allow-same-origin`.
- No secrets in the frontend bundle, logs or repository.
- No debug endpoints, no disabled certificate validation, no public database.
- Temporary uploads stay disposable and are cleaned by TTL.
- Daily `pg_dump` with a tested restore and a defined retention window.
