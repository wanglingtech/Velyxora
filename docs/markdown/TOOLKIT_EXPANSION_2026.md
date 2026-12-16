# VELYXORA — Plan vivo de expansión del toolkit (2026)

> Documento de seguimiento para no perder ninguna decisión, alcance ni fase.
> Actualizar este archivo al cerrar cada fase y antes de cada commit.
>
> Última actualización: 2026-12-16
> Rama de trabajo: `phase/12-sql-diagram` (los commits de fase se integran por PR)
> Estado global: **Fases 1 a 9.1, 6.1, 11 y 12 implementadas; fase 10 pendiente**

## 1. Objetivo

Ampliar VELYXORA sin romper el modelo actual: herramientas gratuitas,
client-first, privadas cuando es posible, con avisos honestos cuando una
capacidad depende del navegador, del sistema operativo o de un binario nativo.

Los seis frentes solicitados son:

1. Footer opaco a ancho completo, igual que el topbar; bugs de tablet del árbol
   navideño y del botón de villancicos; bloqueo de scroll y cierre al hacer clic
   fuera en **todos** los modales.
2. Botón **Regresar** que vuelve a la categoría/herramienta de origen, no
   siempre a Inicio.
3. Paneles de trabajo cómodos en escritorio, tablet y móvil, empezando por
   Markdown → HTML.
4. Catálogo ampliado: todos los emojis posibles, biblioteca de iconos con 20+
   fuentes, stickers de WhatsApp (estáticos, animados, con sonido y GIF),
   archivador ZIP/7z y pruebas de periféricos.
5. Categoría **Redes**: diagnóstico Wi-Fi, Wi-Fi cercanas, Bluetooth y envío
   local seguro estilo LocalSend.
6. Editor HTML/CSS/JS con clases/composabilidad.

## 2. Decisiones aceptadas

El usuario aceptó las recomendaciones del plan:

| Tema | Decisión |
| --- | --- |
| Redes | **A**: navegador con diagnóstico real, avisos honestos y compartir por WebRTC. Wi-Fi SSID y LocalSend nativo quedan para un agente local opcional futuro; no se prometen funciones imposibles en una web. |
| Stickers animados/sonido | **Híbrido**: estático en cliente; animado y Ogg/Opus con FFmpeg del backend cuando el navegador no pueda garantizar el formato. Aviso explícito de procesamiento en servidor. |
| 7z | **WASM en cliente** (lazy), sin subir archivos; ZIP con JSZip ya existente. |
| Editor HTML/CSS/JS | Editor funcional básico ahora (iframe sandbox, pestañas, consola, descarga). La composabilidad de clases se anuncia y se implementa después. |
| Emojis/iconos | Dataset Unicode completo + Iconify (150+ colecciones, 200k+ iconos) con 20+ fuentes destacadas. Caché y fallback offline. |
| Tablet | Aplicar el diagnóstico de código: carol sobre `MobileNav` hasta 1023 px; árbol compacto y por debajo del contenido. |

## 3. Fases, commits y estado

Cada fase se implementa en una sesión, se verifica con `typecheck`, `lint`,
tests y build, y termina con el commit indicado. No se empieza la siguiente sin
cerrar la anterior.

| Fase | Alcance | Commit | Estado |
| --- | --- | --- | --- |
| 1 | Shell: footer full-width, tablet navideña, modales | `fix(shell): full-width footer, tablet decorations and modal scroll lock` | ✅ Completada |
| 2 | Navegación y regreso al origen | `fix(nav): return tools to their originating category` | ✅ Completada |
| 3 | Workspace responsive + Markdown → HTML | `refactor(tools): responsive workspace and markdown split editor` | ✅ Completada |
| 4 | Emojis completos | `feat(emoji): add the full Unicode emoji browser` | ✅ Completada |
| 5 | Biblioteca de iconos | `feat(icons): add multi-source icon library and detail modal` | ✅ Completada |
| 6 | Stickers WhatsApp avanzados | `feat(whatsapp): add animated, sound and GIF stickers` | ✅ Completada |
| 7 | Archivador ZIP/7z | `feat(archive): add multi-file ZIP and 7z export` | ✅ Completada |
| 8 | Redes y envío local | `feat(network): add LAN diagnostics, Bluetooth and secure sharing` | ✅ Completada |
| 8.1 | CI con FFmpeg, verificación de recursos y publicación por fase | `fix(ci): validate media and standalone assets` | ✅ Implementada |
| 9 | Periféricos + editor HTML/CSS/JS | `feat(studio): add isolated web prototyping and local projects` | ✅ Implementada |
| 9.1 | Pantalla completa, salud de discos, Wi-Fi, BLE y escena navideña | [Guía de uso](HARDWARE.md) | ✅ Implementada |
| 6.1 | Stickers: secuencias, pista combinada y silencio selectivo | [Stickers](#fase-6--stickers-de-whatsapp) | ✅ Implementada |
| 10 | Digitalización con VELYXORA Bridge | `feat(scanner): add native scanning and multipage documents` | ⏳ Pendiente |
| 11 | Editor SVG | `feat(svg): add isolated vector editor and exports` | ✅ Implementada |
| 12 | Diagramas relacionales desde SQL | `feat(erd): map SQL schemas to relational diagrams` | ✅ Implementada |
| 13 | Diagramas UML | `/tools/uml-studio` | Publicado (#28) |
| 14 | Editor de CV | `/tools/cv-studio` | Implementado |
| 15 | QA cross-platform, docs y release | `chore(release): verify cross-platform behavior and document tools` | ⏳ Pendiente |

**Publicación:** trabajar en `phase/<fase>` con commits normales en GitHub.
Vercel omite esas ramas y `dependabot/**`. Fusionar un PR a `main` al cerrar
la fase tras validar CI. La regla 29613227 exige la compilación aislada de
GitHub Actions con la rama actualizada. Conservar el nombre del trabajo
`Build Frontend Only (Vercel Simulation)` o actualizar también la regla.
Comprobar el SHA en producción, `/tools/local-share`, `/art/catalog.json` y
`/art/emoji/1F600.svg`. Si falla, restaurar la última versión funcional en
Vercel y corregir mediante PR. Configurar Oracle Cloud al finalizar las fases.

## 4. Fase 1 — completada

### Cambios aplicados

- El `Footer` salió de `<main>` en `App.tsx`; ahora es hermano del contenedor
  flex principal y ocupa el ancho completo del viewport.
- El footer usa `bg-[#08090D]/90` + `backdrop-blur-md`, igual que el Header, y
  se eliminó el override de Christmas que lo hacía 62 % transparente
  (`index.css`).
- Se eliminó `mt-16`; el footer conserva `pb-24` en móvil/tablet para no quedar
  debajo de `MobileNav` y `lg:pb-10` en escritorio.
- El botón de villancicos se eleva por encima de `MobileNav` hasta 1023 px
  (`bottom: 4.75rem + safe-area`) y baja a `1.5rem` en escritorio.
- El árbol navideño se compacta a 140 px en tablet (768–1023 px) y su capa baja
  a `z-index: 1`; `<main>` tiene `relative z-10`, por lo que las tarjetas ya no
  quedan cubiertas por la decoración.
- Se creó `frontend/src/hooks/useModalBehavior.ts`:
  - `useScrollLock`: bloqueo reference-counted de `body`/`html`, con
    compensación de scrollbar, `position: fixed` para iOS y restauración de la
    posición de scroll.
  - `useEscapeToClose`: cierre con Escape.
  - `useFocusTrap`: foco inicial, trampa de Tab y restauración del foco previo.
- Se aplicó el bloqueo/cierre a `CommandPalette`, `SupportPromptModal`,
  `ThemePreviewModal`, el QR de `SupportView` y el `Sidebar`.
- `CommandPalette` ahora cierra al hacer clic en el fondo y declara
  `role="dialog"` / `aria-modal`.
- Tests actualizados en `frontend/test/shellResponsive.test.ts`.

### Verificación de la Fase 1

- [x] `npm run typecheck`
- [x] `npx tsx --test frontend/test/shellResponsive.test.ts frontend/test/toolkitNavigation.test.ts`
- [x] `npm run lint`
- [x] `npm run build:frontend`
- [x] Revisión visual 390 / 768 / 1024 / 1920 px: footer a ancho completo, sin overflow horizontal.
- [x] Revisión visual de Christmas en móvil y tablet: carol 20 px sobre `MobileNav`; árbol compacto y por debajo del contenido.
- [x] Revisión de modales: la paleta bloquea `body`/`html` con `position: fixed`, restaura el scroll y cierra al hacer clic fuera.
- [x] Logo 3.1 añadido al README global (`frontend/public/brand/velyxora-logo-3-1.webp`).

## 5. Fase 2 — completada

### Cambios aplicados

- Nuevo `frontend/src/services/toolOrigin.ts`:
  - `ToolOrigin` (`home`, `category`, `favorites`, `history`, `search`, `view`,
    `direct`) y `normalizeToolOrigin` para leer `history.state` sin confiar en
    valores manipulados.
  - `createToolOrigin` / `searchToolOrigin` capturan la vista de origen.
  - `categoryIdForTool` deriva la categoría de un enlace directo; la pertenencia
    explícita a un grupo gana (CSV/Markdown vuelven a Converters, no a Dev
    Tools; JWT vuelve a Dev Tools; imágenes a Images).
  - `resolveToolBackTarget` devuelve `view`, `param`, `path` y etiqueta
    (“Volver a Dev Tools”). Categorías desconocidas degradan a `/category/all`.
- `App.tsx` guarda el origen en `history.state` (`toolOrigin`, `fromToolList`):
  - desde una lista se usa `pushState`;
  - abrir otra herramienta dentro de una herramienta usa `replaceState` para no
    apilar herramientas;
  - `Regresar` usa `history.back()` cuando la entrada de origen sigue detrás y
    `replaceState` en enlaces directos, sin duplicar entradas;
  - `popstate` restaura el origen guardado y un enlace directo deriva la
    categoría de la herramienta.
- `ToolRunner` recibe `backLabel`: muestra “Volver a Dev Tools” desde `sm`,
  “Regresar” en móvil, y conserva la etiqueta completa en `aria-label`/`title`.
- La paleta conserva la vista subyacente como origen; abierta dentro de una
  herramienta mantiene el origen original.
- Tests nuevos en `frontend/test/toolOrigin.test.ts`.

### Verificación de la Fase 2

- [x] `npm run typecheck`
- [x] `npx tsx --test frontend/test/toolOrigin.test.ts frontend/test/routingProduction.test.ts frontend/test/shellResponsive.test.ts`
- [x] `npm run lint`
- [x] `npm run build:frontend`
- [x] Navegador: `/category/dev-tools` → Decodificador JWT → Regresar → `/category/dev-tools` con “Volver a Dev Tools”.
- [x] Navegador: enlace directo `/tools/jwt-decoder` → Regresar → `/category/dev-tools`.
- [x] Navegador: paleta desde Images → JWT → Regresar → `/category/images` con “Volver a Images”.
- [x] Navegador: herramienta A → paleta → herramienta B → Regresar → categoría original sin apilar herramientas.
- [x] Navegador: Favoritos → herramienta → Regresar → `/favorites` con “Volver a Favoritos”.

## 6. Fase 3 — completada

### Cambios aplicados

- Nuevo `frontend/src/components/tools/workspace/ToolWorkspace.tsx` con
  primitivas reutilizables: `ToolWorkspace` (ancho `default`/`wide`),
  `ToolPanel`, `OutputPanel`, `ActionBar` y `SegmentedTabs`; los estilos de
  botón viven en `workspaceStyles.ts` para no romper Fast Refresh.
- `ToolRunner` usa `ToolWorkspace` y ensancha el lienzo en escritorio para
  editores, texto, creativas, WhatsApp, utilidades y voz (`max-w-6xl`), sin
  afectar a las herramientas de imagen/archivo que conservan su foco.
- Nuevo `frontend/src/components/tools/subtools/MarkdownWorkspace.tsx`:
  - split editor/preview en escritorio y pestañas Editor/Resultado en móvil;
  - toolbar sticky con encabezado, negrita, cursiva, código, enlace, lista y
    cita, más atajos Ctrl/Cmd+B, +I y +K;
  - importación por selector o arrastrando `.md`/`.markdown`/`.txt` (máx. 2 MB),
    ejemplo, limpieza, contador de palabras/caracteres/líneas;
  - pestañas Vista previa/HTML, copiar HTML y descargar `.html`;
  - HTML escapado por el conversor y sanitizado de nuevo antes de renderizar
    (`script`, `iframe`, `style`, eventos inline, `javascript:`, `url()`).
- Nuevo `frontend/src/services/markdownService.ts` con `renderMarkdown`,
  `sanitizeRenderedHtml`, `applyMarkdownEdit`, estadísticas y nombre de descarga.
- CSV/JSON, diff, color, hash, QR, contraseñas, TTS y WhatsApp revisados a
  360 px: sin scroll horizontal y acciones alcanzables.
- CSS `md-preview` para partir URLs/código largo, listas, citas, tablas e
  imágenes dentro del panel.

### Verificación de la Fase 3

- [x] `npm run typecheck`
- [x] `npm run lint`
- [x] `npx tsx --test frontend/test/markdownWorkspace.test.ts frontend/test/convertersUtilitiesDevTools.test.ts frontend/test/toolkitNavigation.test.ts frontend/test/toolOrigin.test.ts`
- [x] `npm run build:frontend`
- [x] Navegador 390 px: split oculto, pestañas visibles, negrita aplicada, importación `.md`, HTML copiable y `<script>` neutralizado.
- [x] Navegador 1440 px: editor y preview a 568 px cada uno, sin overflow.
- [x] Auditoría 360 px en CSV/JSON, color, diff, hash, QR, contraseñas, TTS, WhatsApp, JWT, JSON y unidades: `scrollWidth` igual al viewport.

## 7. Fases pendientes — alcance detallado

### Fase 4 — Emojis completos ✅

Emojibase 18: 1.923 entradas base y 2.040 variantes. Las 380 combinaciones
de tonos mixtos tienen ficha propia; el selector permite acceder a las demás.
Los índices ES/EN se cargan por separado bajo demanda. Desde la fase 5, el
catálogo, detalle y PNG usan SVG locales de Twemoji (Twitter, CC BY 4.0)
y Noto Emoji (Google, Apache 2.0). El build exige cobertura de las 3.963
variantes, incluidas 270 banderas. Al pegar Unicode manda la app receptora.

Verificación: sin desbordamiento horizontal a 360, 768 y 1440 px. En móvil
se comprobó «red heart», bloqueo de scroll, cierre exterior y descarga PNG de 👋🏽.

- Dataset Unicode completo con nombres, keywords, categorías, tonos de piel y
  secuencias ZWJ; carga lazy.
- Búsqueda en español/inglés, categorías, recientes y favoritos.
- Copiar, descargar PNG y fallback visual para SO sin glifo.
- Tests de integridad del dataset y búsqueda.

### Fase 5 — Biblioteca de iconos ✅

Ruta `/tools/icon-library`, en Imagen → Diseño, separada de Icon Maker.
El generador `.scripts/art.mjs` lee los paquetes fijados en `package-lock.json`.
Selecciona colecciones monocromas con enlaces de autor y licencia, hasta
16.000 iconos por colección. En esta versión: 187 colecciones, 290.595
iconos. Los nombres están en inglés. El índice se descarga al abrir la herramienta;
los dibujos se sirven en bloques de 128 con caché de sesión (64 bloques).
El CSS referencia el SVG descargado en la misma carpeta. Los ejemplos
HTML, React y Vue emplean esa clase local; revisar la licencia de cada fuente.

- Iconify como agregador (150+ colecciones) + 20 fuentes destacadas.
- Búsqueda/filtro por nombre, colección y categoría.
- Personalización: color, tamaño, forma, fondo, rotación/flip.
- Modal de detalle: SVG/PNG/WebP, clases, snippets React/Vue/HTML/CSS,
  licencia, atribución y enlace a la fuente.
- Caché de búsquedas, debounce, aviso offline y respeto de licencias.

Validación: typecheck, lint, 205/205 tests y build. En la compilación de
producción se decodificaron y dibujaron los 3.963 SVG en canvas sin imágenes
vacías, además de las 270 banderas desde la cuadrícula móvil. Biblioteca sin
desbordamiento a 360, 768 y 1440 px. Descargas de Lucide arrow-left en los
tres formatos tras aplicar fondo circular y rotación. Modal con bloqueo y
cierre al pulsar fuera.

### Fase 6 — Stickers WhatsApp ✅

WhatsApp Tools → Stickers para WhatsApp (`/tools/sticker-maker`). Foto, portada
y ZIP se procesan en el navegador. GIF o vídeo y Sonido usan `POST /api/stickers`
con sesión, CSRF, límite de 25 MB y dos conversiones simultáneas por proceso.
Requiere FFprobe y FFmpeg con `libwebp_anim` y `libopus`. El servidor recibe
el original al generar y elimina el directorio temporal al finalizar.

Para asociar sonido: añadir la foto o animación al paquete, generar la pista,
pulsar «Usar en mi paquete» y «Aplicar sonido» al sticker elegido. El ZIP
incluye hasta 30 stickers, `icon.png`, pistas Ogg opcionales, `manifest.json`
y `LEEME.txt`. Es un paquete de recursos, no un instalador de WhatsApp.
El WebP no reproduce audio. El paquete se mantiene en memoria hasta salir.

- Estático 512×512 ≤ 100 KB.
- Animado 512×512 ≤ 500 KB y ≤ 10 s.
- Icono de pack 96×96 PNG.
- GIF y audio Ogg/Opus; sonido ≤ 10 s (5 s si viene de vídeo).
- Recorte, fps, loop, medidor de tamaño y auto-calidad.
- Exportación individual y pack ZIP con manifiesto/instrucciones.
- Validadores de tamaño, duración y cabecera WebP/Opus.

#### Fase 6.1 — entrada múltiple y audio selectivo ✅

`POST /api/stickers` mantiene compatibilidad con `file` y admite `files[]`
(imágenes, GIF o vídeos en orden), `track` opcional, `itemSeconds` JSON y los
silencios `muteVideo` / `muteTrack`.

- Hasta 8 elementos, 25 MiB por archivo, 75 MiB en conjunto y 10 s totales
  (5 s si el audio procede de vídeo). La UI valida antes de enviar y muestra
  el orden, miniaturas, duración por elemento y total; permite reordenar,
  quitar y ajustar duraciones.
- Modos **Animado** y **Con sonido** con vista previa de la pista, elección de
  fuente de audio (vídeo, pista o mezcla) y silencio selectivo. El servidor
  devuelve el WebP animado y, si corresponde, un Ogg/Opus separado con
  `audioStatus`, `audioSource` y `muted`. **El WebP nunca contiene audio.**
- FFmpeg concatena la secuencia en el orden recibido, combina el audio elegido
  y mantiene el demuxer forzado por firma, `-protocol_whitelist file`,
  `max_pixels`, timeouts por proceso, límite de 2 conversiones concurrentes,
  mkdtemp/rm en `finally` y las protecciones de sesión/CSRF existentes.
- El ZIP conserva el orden, la pista elegida y un manifiesto por sticker con
  `sequence`, `audio.source`, `audio.selectedTrack`, `audio.mutedSources`,
  `audio.silenced` y una nota que explica que el audio va en Ogg separado.
- La zona vacía de selección de archivos (editor local y estudio de stickers)
  usa fondos, borde discontinuo y botón propios, con soporte de arrastre.
- La copia de código y texto usa `services/clipboard.ts`: API asíncrona con
  respaldo `textarea` + `execCommand` dentro del mismo gesto y aviso de
  éxito/fallo; corrige la copia incompleta en móvil.

Verificación: typecheck/lint/build correctos, 241 pruebas de frontend y prueba
HTTP real con FFmpeg/FFprobe 9 de secuencias de imágenes + pista, mezcla,
silencios y límites (422/413). La conversión en producción depende del backend
Railway, actualmente `404 Application not found`.

Verificación: typecheck, lint, builds de frontend/backend, 206/206 tests
de frontend y prueba HTTP de conversión real (GIF, MP4, WAV, audio ausente
y duración inválida). Cuatro pestañas sin desbordamiento a 360, 768 y 1440 px.
Descargas de PNG y ZIP verificadas en navegador a 360 px.

### Fase 7 — Archivador ✅

Typecheck, lint, 211/211 pruebas de frontend y build correctos.
Se generaron ZIP y 7z desde la vista previa de producción.

Ruta: Utilidades → Archivador ZIP y 7z (`/tools/archive-maker`). Admite
selecciones sucesivas y arrastre de archivos. Las carpetas se recorren donde
el navegador lo permite; se omiten las carpetas vacías. Las rutas finales se
muestran antes de comprimir. Las colisiones se numeran, también al aplanar.

Máximo 2.000 archivos y 256 MB de entrada por operación. Aviso de memoria
desde 64 MB o con compresión máxima. Cada formato se ejecuta en un worker
independiente que termina al cancelar, salir o completar. ZIP indica porcentaje;
7z muestra actividad sin estimar un porcentaje. El módulo WASM se solicita
solo al comprimir en 7z. Los datos se procesan en el dispositivo.

Verificación en Windows: WinRAR comprobó y extrajo ambos formatos. Se verificaron
el contenido, las rutas Unicode, los duplicados y un archivo vacío. Los cuatro
niveles de 7z generaron archivos. Cancelación y reinicio con 64 MB; sin
desbordamiento horizontal a 360, 768 y 1440 px. Pendiente de la revisión
multiplataforma: Archive Utility en macOS para ZIP.

Corrección de navegación de fase 6 (`f9bb047`): la ruta específica de
stickers tiene prioridad sobre el editor general de WhatsApp.

- Selección múltiple de archivos y carpetas; reordenar/quitar.
- ZIP con JSZip; 7z con WASM lazy.
- Niveles de compresión, conservación de rutas y nombres saneados.
- Sin subir archivos; aviso de memoria para volúmenes grandes.
- Verificación abriendo el resultado con 7-Zip/WinRAR/Archive Utility.

### Fase 8 — Redes ✅

**Despliegue:** Vercel instala y compila en `frontend/` con `npm ci` y
`npm run build`. Mantener disponibles los archivos externos de `.scripts/`.
Actualizar ambos manifiestos y lockfiles al añadir dependencias compartidas.
Antes de fusionar, comprobar `Build Frontend Only (Vercel Simulation)` en CI:
una compilación desde la raíz puede ocultar dependencias ausentes.

Acceso: `/category/network`. Las cuatro herramientas funcionan sin una cuenta.

| Herramienta | Ruta y alcance |
|---|---|
| Diagnóstico de red | `/tools/network-check`. Estado y perfil del navegador, mediana de cinco descargas HTTP y prueba de descarga corta contra el propio sitio. DNS sobre HTTPS (`example.org`) e IP pública consultan Cloudflare solo al pulsar el botón correspondiente. No mide la velocidad máxima de la LAN. |
| Wi-Fi y dispositivos | `/tools/wifi-info`. Guía de redes cercanas por sistema y lectura local del inventario CSV del router (hasta 256 KB y 1.000 filas). La lista es una instantánea importada; no se explora la subred ni se enumeran SSID desde el navegador. |
| Explorador Bluetooth | `/tools/bluetooth-check`. Selector de un dispositivo BLE, conexión y consulta de servicios y características autorizados de batería e información del dispositivo. Desconexión manual o al salir. Requiere contexto seguro y soporte de Web Bluetooth. |
| Envío local | `/tools/local-share`. Canal WebRTC fiable y ordenado, cifrado DTLS, sin STUN/TURN ni servidor de señalización. Hasta 20 archivos y 256 MB en memoria por sesión. El destinatario debe aceptar antes del envío de los bytes. |

**Vinculación:** abrir Envío local en ambos equipos mediante HTTPS antes de
quedarse sin Internet. Seleccionar Enviar y Recibir respectivamente. Pasar la
oferta al receptor por QR o texto; devolver la respuesta al emisor en 90 s.
Comparar en persona las dos huellas de ocho dígitos hexadecimales antes de
confirmar. Los códigos contienen datos de conexión, no se publican ni guardan.
Guardar los archivos recibidos antes de reiniciar o cerrar. El enlace requiere
conectividad directa entre los equipos; algunas redes de invitados aíslan los
clientes. No es interoperable con LocalSend.

El lector de QR usa la cámara del propio sitio con permiso explícito y detiene
las pistas al leer, cancelar o salir. Las cabeceras de Vercel y del servidor
permiten cámara y Bluetooth al mismo origen y la ejecución WASM del archivador.

- Diagnóstico: estado, tipo de conexión, latencia, DNS-over-HTTPS, IP pública
  opcional, test de velocidad.
- Wi-Fi cercanas: aviso de capacidad; el navegador no enumera SSID.
- Bluetooth: Web Bluetooth donde exista; permisos, servicios y características;
  fallback informativo en Safari/iOS/Firefox.
- Envío local: WebRTC data channel, handshake por QR/código, E2E, sin cuenta,
  sin servidor de señalización; límites y estado de conexión visibles.
- No afirmar compatibilidad con el protocolo LocalSend sin agente local.

Verificación: `npm run typecheck`, `npm run lint`, pruebas de frontend y build
correctos. Las pruebas cubren el registro de las cuatro herramientas, códigos
de vinculación, huella de certificados, límites de recepción y consultas
externas bajo demanda. La prueba con cámara, Bluetooth y dos equipos WebRTC
requiere hardware y permisos del entorno local.

### Fase 9 — Periféricos + editor

`/category/devices`: ocho pruebas locales. La cámara y el micrófono se activan
por separado. El disco admite informes Windows/SMART y una prueba independiente de 1 MiB temporal en OPFS. USB, serie e HID muestran
identificación y BLE consulta servicios. La disponibilidad depende del equipo,
HTTPS y permisos. Validar con periféricos reales en cada sistema antes de
afirmar compatibilidad completa.

`/tools/web-studio`: CodeMirror con tres pestañas, Ctrl/⌘+Enter para ejecutar,
Ctrl/⌘+S para guardar. Borrador local de 1 MiB; al recuperar o importar se
requiere ejecución manual. La vista usa un documento aislado de origen opaco
y un canal de mensajes propio. No ofrece límite duro de CPU: ejecutar solo
código de confianza. Las bibliotecas opcionales usan versiones fijas desde
jsDelivr y caché por navegador (512 KiB por archivo, aviso al 80 % de cuota
estimada, bloqueo de nuevas descargas al 95 %). El JSON conserva las fuentes;
el ZIP incluye bibliotecas activas y servidor local para Node.js. Evaluar
Node.js dentro del navegador por separado: compatibilidad, aislamiento,
licencia comercial y consumo antes de activar un runtime o instalación npm.

Tema de Navidad: `/svg/themes/christmas/santa.svg` aportado por el usuario. Mantener
transparencia, cinco renos, vuelo de izquierda a derecha y movimiento reducido.
La guirnalda usa `/svg/themes/christmas/lights.svg` con secuencia LED y patrón
horizontal repetible (16 bombillas por patrón y fases CSS, sin filtros).
Rendimiento navideño: se eliminaron los filtros SVG (`feGaussianBlur`/
`feDropShadow`) de `tree.svg`, `fireplace.svg` y `santa.svg`; los halos son
círculos estáticos de baja opacidad. La nieve adapta fps, copos y DPR según
`hardwareConcurrency`/`deviceMemory`; `contain: layout paint style` aísla la
guirnalda y la nieve; el movimiento reducido oculta la escena animada.

**Requisito de prototipado:** editor de código profesional y cómodo con paneles
HTML, CSS y JavaScript, números de línea, resaltado de sintaxis, sangría,
atajos, diagnóstico de errores y consola. Vista previa aislada con ejecución
manual y automática, paneles ajustables en escritorio y pestañas en móvil.
Conservar borradores, clases reutilizables y exportación del prototipo.

- Cámara, micrófono, altavoces, disco (OPFS/File System Access), teclado/ratón,
  gamepad, pantalla y tarjetas USB/Serial/HID/Bluetooth.
- Permisos explícitos, estados denegados y matriz de capacidades por navegador.
- Editor HTML/CSS/JS en iframe sandbox sin `allow-same-origin`; consola,
  plantillas, import/export y descarga.
- Clases CSS reutilizables: tarjeta, centro y mosaico.

### Fase 9.1 — Correcciones de uso real

`/tools/web-studio?workspace=full` abre el editor sin navegación. Elige vista
dividida, solo código o solo resultado. La consola se puede plegar y el
resultado admite pantalla completa. Pega HTML completo, CSS y JS por separado;
`styles.css` y `app.js` se sustituyen en la exportación. El prototipo tiene
un `localStorage` temporal (métodos, 512 KiB) entre ejecuciones de la pestaña,
sin acceso al origen de VELYXORA. Al recargar se pierde; el borrador de código
se conserva. El almacenamiento no se incluye en la exportación.

[Discos y Redes](HARDWARE.md) · [Escena navideña](../themes/christmas.md) ·
[Catálogo](IMPLEMENTATION_STATUS.md) · [Hoja de ruta](ROADMAP.md)

### Fase 11 — Editor SVG ✅

Ruta: Dev Tools → Editor SVG (`/tools/svg-editor`), herramienta local sin subida.
CodeMirror con resaltado, números de línea, ajuste de línea, sangría con Tab y
atajo Ctrl/⌘+Enter. Valida XML, raíz `<svg>`, `xmlns` y límite de 1 MiB; muestra
errores por línea. Incluye ejemplos, importación de `.svg`, borrador local y
descarga SVG o PNG con transparencia (escala 1×/2×/4×, límite de 4096 px por
lado y 16 MP; el PNG nunca ejecuta scripts).

La vista previa se renderiza en `/svg-studio/frame.html`, un iframe sandbox de
origen opaco (`allow-scripts` sin `allow-same-origin`) con HTML/CSS/JS en
archivos separados, comunicado por `MessageChannel` con nonce. Fondo de
cuadrícula para transparencia, fondos oscuro/claro, zoom 25–400 %, diseño
dividido o pestañas en móvil y consola de mensajes. Los scripts, atributos
`on*`, URLs `javascript:` y recursos externos se detectan y eliminan por
defecto; solo se permiten con casillas explícitas y la CSP de la vista bloquea
conexiones y medios (`connect-src`/`media-src` no permitidos). La exportación
PNG sanea siempre sin scripts. `vercel.json` y `backend/src/app.ts` aplican la
CSP de la vista; las pruebas verifican rutas, registro y saneado.

Verificación: 8 pruebas nuevas de SVG (validación, riesgos, zoom/PNG, registro,
aislamiento y CSP) y comprobación visual en navegador.

### Fase 10 — Digitalización con VELYXORA Bridge

- 10A: categoría `/category/scanning` y captura desde cámara o archivos.
- 10B: miniaturas reordenables, recorte, perspectiva, rotación, orientación,
  limpieza, ajustes por lote, originales recuperables y borradores locales.
- 10C: OCR, PDF buscable, Word visual o editable, imágenes y ZIP. Separar tamaño
  de captura del formato de salida (A4, A5, carta, legal y personalizado).
- 10D: Bridge local opcional con autorización explícita, origen permitido,
  vinculación revocable y detección de escáneres multifunción. Consultar capacidades
  antes de ofrecer DPI, color, cristal, ADF o dúplex. Evaluar WIA/TWAIN en Windows,
  Image Capture en macOS, SANE en Linux y eSCL en red. Validar con hardware real.

### Fase 12 — Uso del diagrama relacional

En Dev Tools → `/tools/sql-to-diagram`, elige el dialecto e importa o pega
hasta 300 000 caracteres. El análisis no ejecuta SQL. El borrador de texto
y dialecto se guarda en el navegador. Selecciona un aviso para ir al código.
SQL, SVG y Web Studio muestran números de línea y diagnósticos de sintaxis;
la cobertura es parcial y no sustituye la validación del motor de destino.

En pantalla completa puedes ocultar el editor y cambiar las cardinalidades
desde el lienzo o Relaciones. Los ajustes se exportan con el esquema en JSON
o con el diagrama completo en PNG, JPG, JPEG, WebP o SVG. El zoom no recorta
la descarga. Para diagramas grandes conviene SVG (NN significa NOT NULL).

### Fases 11 a 14 — Nuevos editores

- **11, SVG**: código y previsualización aislada, errores XML, zoom, cuadrícula
  de transparencia y exportación SVG/PNG; controlar scripts y recursos externos.
- **12, SQL a diagrama relacional**: analizar DDL sin ejecutarlo; elegir dialecto,
  documentar cobertura progresiva (PostgreSQL, MySQL/MariaDB, SQLite, SQL Server,
  Oracle), señalar sintaxis no admitida. Cabeceras, esquemas, tipos, nulabilidad,
  PK/FK compuestas, unicidad, relaciones y cardinalidades editables.
- **13, UML**: siete tipos estructurales y siete de comportamiento. En Diseño,
  añade elementos y conexiones; en Código usa `tipo id X Y | nombre | detalle`
  y `origen relación destino | etiqueta`. Un borrador local por tipo. Exporta
  `.uml` para reeditar, o SVG, PNG, JPG, JPEG y WebP para compartir.
- **14, CV**: `/tools/cv-studio`. Órbita, Editorial y Bosque son plantillas
  originales de VELYXORA. El código es texto propio, no LaTeX: `#` nombre,
  `##` sección, `###` cargo, `---` página y `@foto1` recurso en línea propia.
  Pulsa un texto de la vista A4 para editarlo. El borrador queda en el navegador.
  Guarda el JSON con imágenes para reabrirlo o descarga PDF con texto seleccionable.
  Límites: 20 páginas, 10 imágenes, 30 000 caracteres y 1000 líneas.

Evaluar SaaS después de validar costes y licencias. Sin habilitar pagos ni
enviar proyectos a servidores en estas fases.

### Fase 15 — QA y release

- Matriz Windows/macOS/Linux/Android/iOS y navegadores principales.
- Responsive 360/768/1024/1440, accesibilidad, reduced motion.
- Presupuesto de bundle, lazy loading y errores de red.
- README, CHANGELOG, este documento y despliegue en preview.

## 8. Matriz de capacidades (realidad del navegador)

| Capacidad | Chrome/Edge | Firefox | Safari/iOS | Nota |
| --- | --- | --- | --- | --- |
| Cámara/micrófono | ✅ | ✅ | ✅ | Permiso + HTTPS |
| Pantalla | ✅ | ✅ | ⚠️ | `getDisplayMedia` |
| Web Bluetooth | ✅ (escritorio) | ❌ | ❌ | No enumera SSID |
| WebUSB/Serial/HID | ✅ | ❌ | ❌ | Requiere permiso |
| File System Access | ✅ | ❌ | ❌ | Fallback OPFS/descarga |
| OPFS | ✅ | ✅ | ✅ (moderno) | Benchmark local |
| WebRTC data channel | ✅ | ✅ | ✅ | Handshake manual/QR |
| Escaneo Wi-Fi SSID | ❌ | ❌ | ❌ | Solo agente/nativo |
| Descubrimiento LocalSend | ❌ | ❌ | ❌ | Solo agente/nativo |
| WebP estático | ✅ | ✅ | ✅ | Canvas/WASM |
| WebP animado | ⚠️ | ⚠️ | ⚠️ | FFmpeg/WASM dedicado |
| Ogg/Opus | ⚠️ | ⚠️ | ⚠️ | `opus-recorder`/FFmpeg |

## 9. Riesgos y notas técnicas

- **jSquash WebP** solo codifica imágenes estáticas (verificado en su
  documentación). No usarlo para animaciones.
- **WebP animado**: evaluar un muxer/encoder WASM específico o una ruta FFmpeg
  dedicada; validar tamaño y duración antes de descargar.
- **Ogg/Opus**: `opus-recorder` puede grabar/encode en cliente; para audio de
  vídeo o máxima compatibilidad, usar FFmpeg del backend con aviso.
- **7z WASM**: lazy-load y probar memoria con archivos grandes; si falla,
  mostrar error claro, no fingir éxito.
- **Iconify**: cachear, hacer debounce y mostrar atribución/licencia; no
  scrapear sitios con API key.
- **Emojis**: el set completo pesa; cargar por chunks y ofrecer fallback visual.
- **Redes**: no prometer escaneo nativo desde la web. Si se añade agente local,
  documentar instalación, puerto, CORS y modelo de seguridad.
- **Privacidad**: cualquier ruta que suba archivos debe indicarlo antes de
  ejecutar y usar el almacenamiento efímero existente.

## 10. Cómo continuar

1. Leer este documento y la fase pendiente.
2. Implementar solo esa fase.
3. Ejecutar `npm run typecheck`, `npm run lint`, `npm test` y `npm run build`.
4. Actualizar la tabla de estado y la sección de la fase en este archivo.
5. Commit con el nombre indicado.
6. Reportar el resultado y esperar confirmación para la siguiente fase.

## 11. Registro de cambios del documento

- 2026-12-14: creación del plan vivo; Fase 1 completada; logo 3.1 añadido al
  README global.
- 2026-12-14: Fase 2 completada (origen de herramienta, etiqueta de regreso,
  `history.state`, enlaces directos y tests).
- 2026-12-14: Fase 3 completada (primitivas de workspace, Markdown con split
  editor/preview, sanitización, atajos, importación `.md`, descarga y auditoría
  responsive a 360 px).
- 2026-12-14: el topbar móvil usa el mismo logo 3 rotativo que escritorio
  (ambas variantes alternan también por debajo de `sm`).
- 2026-12-14: Fase 8 completada (diagnóstico de red, Wi-Fi/dispositivos,
  Bluetooth BLE, envío local WebRTC con QR, permisos de cámara/Bluetooth,
  WASM en CSP, registro completo y tests de red).
