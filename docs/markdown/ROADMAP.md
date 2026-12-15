# VELYXORA — Hoja de ruta de producto

Estado de referencia: fase 9.1. Las categorías publicadas y sus rutas se
registran en [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). El alcance
técnico y los criterios de validación están en
[TOOLKIT_EXPANSION_2026.md](TOOLKIT_EXPANSION_2026.md).

| Fase | Categoría prevista | Herramientas y entregable |
|---|---|---|
| 10 | Digitalización | Captura con cámara, importación, recorte y perspectiva, rotación, orden de páginas, A4/A5/carta, OCR, PDF y Word. Bridge local opcional para escáneres físicos, ADF, DPI y dúplex según controlador. |
| 11 | Imágenes / SVG | Editor SVG independiente con validación, vista transparente, zoom y exportación SVG/PNG. |
| 12 | Diagramas / bases de datos | Importar SQL sin ejecutarlo. Tablas, cabeceras, tipos, PK/FK simples y compuestas, cardinalidad y edición de relaciones. Informar dialectos admitidos y errores. |
| 13 | Diagramas / UML | Clases, secuencia, actividades, estados y casos de uso. Edición visual y por código, exportación de fuente y gráficos. |
| 14 | Documentos / CV | Plantillas originales, editor de código, vista paginada, secciones, saltos, exportación de proyecto y PDF. |
| 15 | Verificación | Pruebas reales en escritorio y móvil, accesibilidad, rendimiento, licencias y documentación. |

## Mejora pendiente — stickers de WhatsApp (fase 6.1)

- **GIF o vídeo:** permitir una o varias imágenes para construir una secuencia
  animada, o uno o varios vídeos. El editor debe mostrar el orden, permitir
  quitar o reordenar elementos y calcular la duración total antes de convertir.
- **Sonido:** permitir una pista de audio y, después, una o varias imágenes o
  uno o varios vídeos. La pista puede sustituir o acompañar el audio original.
- **Silencio selectivo:** poder silenciar el audio del vídeo o de la pista sin
  perder la imagen, con vista previa y opción de conservar solo una de las
  fuentes.
- **Límites:** validar cantidad, tamaño, duración y formato por elemento y para
  el conjunto; mantener la conversión en servidor con sesión, CSRF y limpieza
  temporal. No prometer audio dentro del WebP: WhatsApp lo guarda aparte.
- **Entrega:** el ZIP debe conservar el orden, la pista elegida y un manifiesto
  que explique qué sticker tiene audio y cuál fue silenciado.

Después: configurar el backend en Oracle Cloud. Evaluar costes y licencias
antes de considerar planes SaaS. No hay planes de pago activos.
El estado actual (API de Railway con `404 Application not found`), la migración
a Oracle y las invariantes de seguridad están en
[PRODUCTION_READINESS.md](PRODUCTION_READINESS.md#current-production-status-december-2026).
La validación con discos, escáneres, impresoras y Bluetooth reales está en
[HARDWARE.md](HARDWARE.md#validación-física-pendiente-post-fases).
