/**
 * Report routes — owned by BE2.
 * Shapes are defined in docs/API.md.
 */
import { Router } from 'express';

import { organizerReport, adminReport, exportReport } from '../controllers/report.controller.js';
import { protect, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/organizer', requireRole('organizer', 'admin'), organizerReport);
router.get('/admin', requireRole('admin'), adminReport);
router.get('/export', requireRole('organizer', 'admin'), exportReport);

export default router;
