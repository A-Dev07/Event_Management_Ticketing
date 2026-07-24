/**
 * Review routes — owned by BE1.
 *
 * Event-scoped reviews are mounted under /api/events/:eventId/reviews from
 * event.routes.js; this router handles the by-id operations.
 */
import { Router } from 'express';
import { z } from 'zod';

import { updateReview, deleteReview, myReviews } from '../controllers/review.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { mongoIdSchema } from '../validators/auth.validator.js';

const router = Router();

router.use(protect);

// Literal path before /:id, or "mine" is parsed as an ObjectId.
router.get('/mine', myReviews);

router.put(
  '/:id',
  validate({
    params: mongoIdSchema,
    body: z.object({
      rating: z.coerce.number().int().min(1).max(5).optional(),
      comment: z.string().trim().max(1000).optional(),
    }),
  }),
  updateReview,
);

router.delete('/:id', validate({ params: mongoIdSchema }), deleteReview);

export default router;
