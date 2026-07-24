import mongoose from 'mongoose';
import crypto from 'node:crypto';

const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];
const BOOKING_STATUSES = ['pending', 'confirmed', 'cancelled', 'expired'];

/** How long a pending booking may hold its seats before they're released. */
export const HOLD_MINUTES = 15;

const bookingSchema = new mongoose.Schema(
  {
    /**
     * Human-facing reference, e.g. EVH-8F3K2M.
     *
     * Shown on the ticket instead of the ObjectId: it's short enough to read
     * over the phone, and it doesn't expose row ordering the way a sequential
     * id would.
     */
    ticketId: { type: String, unique: true, index: true },

    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },

    quantity: {
      type: Number,
      required: true,
      min: [1, 'You must book at least 1 ticket'],
      max: [10, 'You cannot book more than 10 tickets at once'],
    },

    /*
     * Prices are copied onto the booking rather than read from the event at
     * display time. An organizer changing the ticket price later must not
     * rewrite what someone already paid.
     */
    unitPrice: { type: Number, required: true, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },

    coupon: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon', default: null },
    couponCode: { type: String, default: null },

    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'pending', index: true },
    bookingStatus: { type: String, enum: BOOKING_STATUSES, default: 'pending', index: true },

    /** Set by the Stripe webhook in Module 6. */
    paymentIntentId: { type: String, default: null, index: true },

    /**
     * HMAC-signed payload encoded into the QR (Module 7). Never the raw
     * booking id — that would be forgeable by guessing an ObjectId.
     */
    qrToken: { type: String, default: null, select: false },

    checkedIn: { type: Boolean, default: false },
    checkedInAt: { type: Date, default: null },

    cancelledAt: { type: Date, default: null },
    cancellationReason: { type: String, default: null },

    /**
     * When a pending booking's seat hold lapses.
     *
     * Without this, an abandoned checkout holds its seats forever and the
     * event slowly sells out to nobody.
     */
    expiresAt: { type: Date, default: null, index: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(doc, ret) {
        /*
         * `select: false` keeps qrToken out of queries, but a document that
         * was just created or saved still holds it in memory — so toJSON()
         * would serialise it straight into the response.
         *
         * That token is what makes a ticket valid at the door. Leaking it in
         * any API response would let someone mint a working QR code without
         * ever paying. Stripped here so no controller can expose it by
         * accident.
         */
        delete ret.qrToken;
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  },
);

// "My bookings", newest first.
bookingSchema.index({ user: 1, createdAt: -1 });
// Attendee list for an organizer.
bookingSchema.index({ event: 1, bookingStatus: 1 });
// Drives the expiry sweeper.
bookingSchema.index({ bookingStatus: 1, expiresAt: 1 });

bookingSchema.virtual('isCancellable').get(function () {
  if (this.bookingStatus !== 'confirmed') return false;
  // populate('event') required for this to be meaningful.
  const eventDate = this.event?.date;
  if (!eventDate) return false;
  return new Date(eventDate).getTime() - Date.now() > 24 * 60 * 60 * 1000;
});

/**
 * Generates the public ticket reference.
 *
 * Uses crypto rather than Math.random: ticket ids appear in emails and PDFs,
 * and a predictable sequence would let someone guess other people's
 * references. Excludes I/O/0/1 so the code survives being read aloud.
 */
bookingSchema.statics.generateTicketId = function generateTicketId() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  const code = [...bytes].map((b) => alphabet[b % alphabet.length]).join('');
  return `EVH-${code}`;
};

bookingSchema.pre('validate', async function setTicketId(next) {
  if (this.ticketId) return next();

  // Retry on the astronomically unlikely collision rather than 500ing.
  for (let i = 0; i < 5; i++) {
    const candidate = this.constructor.generateTicketId();
    // eslint-disable-next-line no-await-in-loop
    if (!(await this.constructor.exists({ ticketId: candidate }))) {
      this.ticketId = candidate;
      return next();
    }
  }

  next(new Error('Could not generate a unique ticket id'));
});

bookingSchema.statics.PAYMENT_STATUSES = PAYMENT_STATUSES;
bookingSchema.statics.BOOKING_STATUSES = BOOKING_STATUSES;

export default mongoose.model('Booking', bookingSchema);
