/**
 * Wishlist routes — owned by BE1.
 */
import { Router } from 'express';
import { z } from 'zod';

import { getWishlist, toggleWishlist, checkWishlist } from '../controllers/wishlist.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const eventIdParam = z.object({
  eventId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid event id'),
});

const router = Router();

router.use(protect);

router.get('/', getWishlist);
router.get('/check/:eventId', validate({ params: eventIdParam }), checkWishlist);
router.post('/:eventId', validate({ params: eventIdParam }), toggleWishlist);

export default router;
