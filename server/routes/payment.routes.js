/**
 * Payment routes — owned by BE2.
 * Shapes are defined in docs/API.md.
 */
import { Router } from 'express';
import { z } from 'zod';

import {
  handleWebhook,
  simulatePayment,
  createIntent,
  getMyPayments,
  getAllPayments,
} from '../controllers/payment.controller.js';
import { protect, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

/*
 * ⚠ The webhook is deliberately UNAUTHENTICATED and must stay above
 * `router.use(protect)`.
 *
 * Stripe cannot present a JWT. Its authenticity is proved by the signature
 * header instead, which the controller verifies against the raw request body
 * (see the express.raw() mount in app.js). Adding `protect` here would reject
 * every real Stripe delivery.
 */
router.post('/webhook', handleWebhook);

// Development-only fulfilment simulator; the controller 404s it in
// production and whenever real Stripe keys are configured.
router.post(
  '/simulate',
  protect,
  validate({
    body: z.object({
      bookingId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid booking id'),
      outcome: z.enum(['succeeded', 'failed']).optional(),
    }),
  }),
  simulatePayment,
);

router.use(protect);

router.post(
  '/create-intent',
  validate({ body: z.object({ bookingId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid booking id') }) }),
  createIntent,
);

router.get('/my', getMyPayments);
router.get('/', requireRole('admin'), getAllPayments);

export default router;
