import { Router } from 'express';
import multer from 'multer';
import { requireProcessingAuth } from '../middleware/auth';
import { uploadLimit } from '../security/routeLimits';
import { StickerError, stickerMedia } from '../services/stickerMedia';

const router = Router();
const upload = multer({storage:multer.memoryStorage(),limits:{fileSize:25*1024*1024,files:1,fields:6,fieldSize:64}}).single('file');
let running = 0;
router.post('/', requireProcessingAuth, uploadLimit, (req,res) => {
  if (running >= 2) {
    res.status(429).json({success:false,error:{message:'Procesador ocupado. Inténtalo en unos segundos.'}});
    return;
  }
  running++;
  upload(req,res,async error => {
    try {
      if (error || !req.file) {
        res.status(413).json({success:false,error:{message:'Selecciona un solo archivo de hasta 25 MB.'}});
        return;
      }
      const data = await stickerMedia(req.file.buffer,req.body);
      res.set('Cache-Control','no-store').json({success:true,data});
    } catch (cause) {
      const unavailable = (cause as NodeJS.ErrnoException).code === 'ENOENT';
      const message = cause instanceof StickerError ? cause.message : unavailable ?
        'El procesador multimedia no está disponible.' : 'No se pudo convertir el tramo. Comprueba el archivo y su duración.';
      res.status(unavailable ? 503 : 422).json({success:false,error:{message}});
    } finally { running--; }
  });
});
export default router;
