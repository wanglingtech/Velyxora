import { Router } from 'express';
import { getPublicServiceStatus } from '../controllers/serviceStatusController';
import { prisma } from '../db/prisma';

const router = Router();

// Public product operational status. Read-only, no authentication, and
// separate from /api/health (component health).
router.get('/', getPublicServiceStatus);
router.get('/updates', async (_req, res) => {
  const data = await prisma.productNotice.findMany({
    where: { withdrawnAt: null }, orderBy: { createdAt: 'desc' }, take: 10,
    select: { id: true, title: true, message: true, createdAt: true },
  });
  res.set('Cache-Control', 'no-store').json({ success: true, data });
});

export default router;
