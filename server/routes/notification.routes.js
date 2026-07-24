/**
 * Notification routes — owned by BE1.
 */
import { Router } from 'express';

import {
  listNotifications,
  markRead,
  markAllRead,
  deleteNotification,
} from '../controllers/notification.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { mongoIdSchema } from '../validators/auth.validator.js';

const router = Router();

router.use(protect);

router.get('/', listNotifications);
// Literal path before /:id/read so "read-all" isn't parsed as an ObjectId.
router.patch('/read-all', markAllRead);
router.patch('/:id/read', validate({ params: mongoIdSchema }), markRead);
router.delete('/:id', validate({ params: mongoIdSchema }), deleteNotification);

export default router;
