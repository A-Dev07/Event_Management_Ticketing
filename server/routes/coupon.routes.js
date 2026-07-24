/**
 * Coupon routes — owned by BE2.
 * Shapes are defined in docs/API.md.
 */
import { Router } from 'express';

import {
  validateCoupon,
  listCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
} from '../controllers/coupon.controller.js';
import { protect, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { validateCouponSchema, createCouponSchema } from '../validators/booking.validator.js';
import { mongoIdSchema } from '../validators/auth.validator.js';

const router = Router();

router.use(protect);

// Any signed-in user can preview a discount before checking out.
router.post('/validate', validate({ body: validateCouponSchema }), validateCoupon);

// ── Admin ───────────────────────────────────────────────────
router.use(requireRole('admin'));

router.get('/', listCoupons);
router.post('/', validate({ body: createCouponSchema }), createCoupon);
router.put('/:id', validate({ params: mongoIdSchema, body: createCouponSchema.partial() }), updateCoupon);
router.delete('/:id', validate({ params: mongoIdSchema }), deleteCoupon);

export default router;
