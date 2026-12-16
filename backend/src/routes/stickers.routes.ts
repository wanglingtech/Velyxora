import { Router } from 'express';
import multer from 'multer';
import { requireProcessingAuth } from '../middleware/auth';
import { uploadLimit } from '../security/routeLimits';
import { StickerError, stickerMediaBatch } from '../services/stickerMedia';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  // 25 MiB per file on an authenticated, rate-limited route; 75 MiB aggregate is enforced in stickerMediaBatch.
  limits: { fileSize: 25 * 1024 * 1024, files: 9, fields: 20, fieldSize: 2048 }, // NOSONAR typescript:S5693
}).fields([
  { name: 'file', maxCount: 1 },
  { name: 'files', maxCount: 8 },
  { name: 'track', maxCount: 1 },
]);

let running = 0;
router.post('/', requireProcessingAuth, uploadLimit, (req, res) => {
  if (running >= 2) {
    res.status(429).json({ success: false, error: { message: 'Procesador ocupado. Inténtalo en unos segundos.' } });
    return;
  }
  running++;
  upload(req, res, async (error) => {
    try {
      const uploaded = req.files as Record<string, Express.Multer.File[]> | undefined;
      const primary = uploaded?.files?.length ? uploaded.files : (uploaded?.file ?? []);
      const track = uploaded?.track?.[0];
      if (error || (!primary.length && !track)) {
        res.status(413).json({
          success: false,
          error: { message: 'Selecciona hasta 8 archivos de 25 MB cada uno y una pista opcional (máx. 75 MB).' },
        });
        return;
      }
      const data = await stickerMediaBatch(
        primary.map((file) => file.buffer),
        track?.buffer,
        req.body,
      );
      res.set('Cache-Control', 'no-store').json({ success: true, data });
    } catch (cause) {
      const unavailable = (cause as NodeJS.ErrnoException).code === 'ENOENT';
      const message = cause instanceof StickerError ? cause.message : unavailable
        ? 'El procesador multimedia no está disponible.'
        : 'No se pudo convertir el tramo. Comprueba los archivos y su duración.';
      res.status(unavailable ? 503 : 422).json({ success: false, error: { message } });
    } finally {
      running--;
    }
  });
});
export default router;
