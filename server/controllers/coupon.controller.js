import Coupon from '../models/Coupon.js';
import Booking from '../models/Booking.js';
import Event from '../models/Event.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created, paginated, parsePagination } from '../utils/ApiResponse.js';

/**
 * POST /api/coupons/validate
 *
 * Previews a discount before checkout. Uses the same computeDiscount() the
 * booking endpoint uses, so the amount shown here is the amount charged.
 */
export const validateCoupon = asyncHandler(async (req, res) => {
  const { code, eventId, quantity } = req.body;

  const event = await Event.findById(eventId).select('price');
  if (!event) throw ApiError.notFound('Event not found');

  const coupon = await Coupon.findOne({ code: code.toUpperCase() });

  /*
   * A wrong code and an expired code get the same generic response, so the
   * endpoint can't be used to enumerate which codes exist.
   */
  if (!coupon) {
    throw ApiError.badRequest('That coupon code is not valid', { code: 'INVALID_COUPON' });
  }

  const subtotal = event.price * quantity;
  const result = coupon.computeDiscount(subtotal, event._id);

  if (!result.ok) throw ApiError.badRequest(result.reason, { code: 'COUPON_NOT_APPLICABLE' });

  const usedByUser = await Booking.countDocuments({
    user: req.user._id,
    coupon: coupon._id,
    bookingStatus: { $in: ['pending', 'confirmed'] },
  });

  if (usedByUser >= coupon.perUserLimit) {
    throw ApiError.badRequest('You have already used this coupon', { code: 'COUPON_ALREADY_USED' });
  }

  return ok(res, {
    valid: true,
    code: coupon.code,
    type: coupon.type,
    value: coupon.value,
    discount: result.discount,
    subtotal,
    total: subtotal - result.discount,
  });
});

/** GET /api/coupons  (admin) */
export const listCoupons = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });

  const [coupons, total] = await Promise.all([
    Coupon.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Coupon.countDocuments(),
  ]);

  return paginated(res, coupons, { page, limit, total });
});

/** POST /api/coupons  (admin) */
export const createCoupon = asyncHandler(async (req, res) => {
  const code = req.body.code.toUpperCase();

  if (await Coupon.exists({ code })) {
    throw ApiError.conflict('That coupon code already exists', { code: 'COUPON_EXISTS' });
  }

  // A percentage over 100 would produce a negative total.
  if (req.body.type === 'percentage' && req.body.value > 100) {
    throw ApiError.badRequest('A percentage discount cannot exceed 100', {
      errors: [{ field: 'value', message: 'Must be 100 or less' }],
    });
  }

  const coupon = await Coupon.create({ ...req.body, code, createdBy: req.user._id });
  return created(res, { coupon }, 'Coupon created successfully');
});

/** PUT /api/coupons/:id  (admin) */
export const updateCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findById(req.params.id);
  if (!coupon) throw ApiError.notFound('Coupon not found');

  // usedCount is derived from real bookings and must not be hand-edited.
  const { usedCount, code, ...safe } = req.body;
  Object.assign(coupon, safe);
  await coupon.save();

  return ok(res, { coupon }, 'Coupon updated successfully');
});

/** DELETE /api/coupons/:id  (admin) */
export const deleteCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findById(req.params.id);
  if (!coupon) throw ApiError.notFound('Coupon not found');

  /*
   * Deactivate rather than delete once it has been used — bookings reference
   * it, and removing the row would leave those records pointing at nothing.
   */
  if (coupon.usedCount > 0) {
    coupon.isActive = false;
    await coupon.save();
    return ok(res, { coupon }, 'Coupon deactivated (it has already been used, so it was kept for records)');
  }

  await coupon.deleteOne();
  return ok(res, null, 'Coupon deleted successfully');
});
