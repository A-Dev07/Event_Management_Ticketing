import mongoose from 'mongoose';

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Coupon code is required'],
      unique: true,
      trim: true,
      // Stored uppercase so "early20" and "EARLY20" are the same coupon —
      // otherwise a user who types lowercase gets "invalid code".
      uppercase: true,
      minlength: [3, 'Code must be at least 3 characters'],
      maxlength: [20, 'Code cannot exceed 20 characters'],
    },

    description: { type: String, trim: true, maxlength: 200 },

    type: {
      type: String,
      enum: ['percentage', 'fixed'],
      required: true,
      default: 'percentage',
    },

    /** Percent (1–100) when type is percentage, whole rupees when fixed. */
    value: {
      type: Number,
      required: [true, 'Discount value is required'],
      min: [1, 'Discount must be at least 1'],
    },

    /** Caps a percentage discount, e.g. "20% off, up to ₹500". */
    maxDiscount: { type: Number, min: 0, default: null },

    /** Order subtotal required before the coupon applies. */
    minAmount: { type: Number, min: 0, default: 0 },

    /** Empty means the coupon works on every event. */
    applicableEvents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Event' }],

    /** null = unlimited. */
    usageLimit: { type: Number, min: 1, default: null },
    usedCount: { type: Number, min: 0, default: 0 },

    /** Times a single user may redeem it. */
    perUserLimit: { type: Number, min: 1, default: 1 },

    validFrom: { type: Date, default: Date.now },
    validUntil: { type: Date, required: [true, 'An expiry date is required'] },

    isActive: { type: Boolean, default: true },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

couponSchema.index({ isActive: 1, validUntil: 1 });

/**
 * Computes the discount for a subtotal, or explains why it doesn't apply.
 *
 * Kept on the model so the validate endpoint and the booking endpoint share
 * one implementation — two copies of discount maths inevitably diverge, and
 * the version the user is *shown* stops matching the one they're charged.
 *
 * @returns {{ok: true, discount: number} | {ok: false, reason: string}}
 */
couponSchema.methods.computeDiscount = function computeDiscount(subtotal, eventId) {
  const now = new Date();

  if (!this.isActive) return { ok: false, reason: 'This coupon is no longer active' };
  if (this.validFrom > now) return { ok: false, reason: 'This coupon is not valid yet' };
  if (this.validUntil < now) return { ok: false, reason: 'This coupon has expired' };

  if (this.usageLimit !== null && this.usedCount >= this.usageLimit) {
    return { ok: false, reason: 'This coupon has reached its usage limit' };
  }

  if (subtotal < this.minAmount) {
    return { ok: false, reason: `Minimum order of ₹${this.minAmount} required` };
  }

  if (
    this.applicableEvents.length > 0 &&
    !this.applicableEvents.some((id) => id.equals(eventId))
  ) {
    return { ok: false, reason: 'This coupon does not apply to this event' };
  }

  let discount =
    this.type === 'percentage'
      ? Math.floor((subtotal * this.value) / 100)
      : this.value;

  if (this.maxDiscount != null) discount = Math.min(discount, this.maxDiscount);

  // A discount larger than the order would produce a negative total.
  discount = Math.min(discount, subtotal);

  return { ok: true, discount };
};

export default mongoose.model('Coupon', couponSchema);
