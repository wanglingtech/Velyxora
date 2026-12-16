# VELYXORA — Hoja de ruta de producto

Estado de referencia: fase 11. Las categorías publicadas y sus rutas se
registran en [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). El alcance
técnico y los criterios de validación están en
[TOOLKIT_EXPANSION_2026.md](TOOLKIT_EXPANSION_2026.md).

| Fase | Categoría prevista | Herramientas y entregable |
|---|---|---|
| 10 | Digitalización | Captura con cámara, importación, recorte y perspectiva, rotación, orden de páginas, A4/A5/carta, OCR, PDF y Word. Bridge local opcional para escáneres físicos, ADF, DPI y dúplex según controlador. |
| 11 | Imágenes / SVG | ✅ Editor SVG independiente con validación, vista transparente, zoom y exportación SVG/PNG (`/tools/svg-editor`). |
| 12 | Diagramas / bases de datos | Importar SQL sin ejecutarlo. Tablas, cabeceras, tipos, PK/FK simples y compuestas, cardinalidad y edición de relaciones. Informar dialectos admitidos y errores. |
| 13 | Diagramas / UML | Clases, secuencia, actividades, estados y casos de uso. Edición visual y por código, exportación de fuente y gráficos. |
| 14 | Documentos / CV | Plantillas originales, editor de código, vista paginada, secciones, saltos, exportación de proyecto y PDF. |
| 15 | Verificación | Pruebas reales en escritorio y móvil, accesibilidad, rendimiento, licencias y documentación. |

## Mejora completada — stickers de WhatsApp (fase 6.1) ✅

- **GIF o vídeo:** secuencias ordenadas de hasta 8 imágenes, GIF o vídeos, con
  miniaturas, reordenación, borrado, duración por elemento y total visible.
- **Sonido:** pista de audio combinada con imágenes o vídeos; mezcla, solo
  vídeo o solo pista, con vista previa y silencio selectivo por fuente.
- **Límites:** 25 MiB por archivo, 75 MiB en conjunto, 10 s totales y 5 s si el
  audio viene de vídeo, validados en cliente y servidor. La conversión sigue
  en servidor con sesión, CSRF, FFmpeg endurecido y limpieza temporal.
- **Entrega:** WebP animado + Ogg/Opus separado; nunca se promete audio dentro
  del WebP. El ZIP conserva orden, pista elegida y manifiesto con el estado de
  audio/silencio de cada sticker.

Después: configurar el backend en Oracle Cloud. Evaluar costes y licencias
antes de considerar planes SaaS. No hay planes de pago activos.
El estado actual (API de Railway con `404 Application not found`), la migración
a Oracle y las invariantes de seguridad están en
[PRODUCTION_READINESS.md](PRODUCTION_READINESS.md#current-production-status-december-2026).
La validación con discos, escáneres, impresoras y Bluetooth reales está en
[HARDWARE.md](HARDWARE.md#validación-física-pendiente-post-fases).
