import mongoose from 'mongoose';

/**
 * Payment record — the audit trail for money.
 *
 * Separate from Booking because the two have genuinely different lifecycles:
 * a booking can be retried after a failed payment, producing several payment
 * attempts against one booking. Collapsing them would lose that history, and
 * with it the ability to answer "was this person charged twice?".
 */
const paymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },

    /**
     * Stripe PaymentIntent id.
     *
     * Unique + sparse: it's the idempotency key for webhook handling. Stripe
     * retries deliveries and can send the same event more than once, so
     * fulfilment must key off this rather than assuming one delivery.
     */
    stripePaymentIntentId: { type: String, default: null, unique: true, sparse: true },
    stripeChargeId: { type: String, default: null },

    /** Whole rupees, matching the rest of the API. */
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'inr', lowercase: true },

    status: {
      type: String,
      enum: ['pending', 'processing', 'succeeded', 'failed', 'refunded', 'cancelled'],
      default: 'pending',
      index: true,
    },

    method: { type: String, default: null },
    failureReason: { type: String, default: null },

    refundedAmount: { type: Number, default: 0, min: 0 },
    refundedAt: { type: Date, default: null },

    transactionDate: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

paymentSchema.index({ user: 1, createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model('Payment', paymentSchema);
