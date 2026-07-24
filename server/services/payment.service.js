import Booking from '../models/Booking.js';
import Payment from '../models/Payment.js';
import Event from '../models/Event.js';
import Coupon from '../models/Coupon.js';
import { reserveSeats, releaseSeats } from './seat.service.js';
import { refundPayment } from './stripe.service.js';
import { generateTicketToken, generateQrBuffer } from './qr.service.js';
import { sendBookingConfirmationEmail } from './mail.service.js';

/**
 * Payment fulfilment — the state machine behind the webhook.
 *
 * Kept out of the controller for two reasons: it must be callable from the
 * dev simulation endpoint as well as the live webhook, and every branch here
 * needs to be independently testable without a Stripe account.
 *
 * Everything in this file must be IDEMPOTENT. Stripe guarantees at-least-once
 * delivery, retries for up to three days, and will happily send the same
 * event twice. A non-idempotent handler double-counts revenue or double-books
 * seats the first time a retry lands.
 */

/**
 * Marks a booking paid and confirmed.
 *
 * @param {string} paymentIntentId
 * @param {object} [details] chargeId, method
 * @returns {Promise<{status: string, bookingId?: string, message?: string}>}
 */
export async function fulfillBooking(paymentIntentId, details = {}) {
  const booking = await Booking.findOne({ paymentIntentId }).populate('event', 'title date');

  if (!booking) {
    /*
     * No matching booking. Either the intent belongs to another environment
     * sharing this Stripe account, or the booking was hard-deleted.
     *
     * Reported as handled, not as an error — returning a failure would make
     * Stripe retry this forever, and no retry can conjure the record.
     */
    return { status: 'ignored', message: `No booking for intent ${paymentIntentId}` };
  }

  // ── Already done: a retry, or a duplicate delivery ────────
  if (booking.bookingStatus === 'confirmed' && booking.paymentStatus === 'paid') {
    return { status: 'already_fulfilled', bookingId: booking._id.toString() };
  }

  // ── Cancelled before the payment landed → refund ──────────
  if (booking.bookingStatus === 'cancelled') {
    await refundPayment(paymentIntentId);
    await Payment.findOneAndUpdate(
      { stripePaymentIntentId: paymentIntentId },
      { $set: { status: 'refunded', refundedAmount: booking.totalAmount, refundedAt: new Date() } },
    );
    return {
      status: 'refunded',
      bookingId: booking._id.toString(),
      message: 'Payment arrived for a cancelled booking; refunded',
    };
  }

  /*
   * ── Paid after the hold expired ───────────────────────────
   *
   * The user sat on the checkout page past the 15-minute window, the sweeper
   * released their seats, and payment then succeeded. The seats may since
   * have been sold to somebody else, so we cannot simply confirm.
   *
   * Try to take the seats back. If they are gone, refund rather than sell a
   * seat that no longer exists — an oversold event at the door is worse than
   * a refund.
   */
  if (booking.bookingStatus === 'expired') {
    const reclaimed = await reserveSeats(booking.event._id, booking.quantity);

    if (!reclaimed) {
      await refundPayment(paymentIntentId);
      await Payment.findOneAndUpdate(
        { stripePaymentIntentId: paymentIntentId },
        { $set: { status: 'refunded', refundedAmount: booking.totalAmount, refundedAt: new Date() } },
      );
      booking.cancellationReason = 'Paid after the hold expired and seats were no longer available';
      booking.bookingStatus = 'cancelled';
      booking.paymentStatus = 'refunded';
      await booking.save();

      return {
        status: 'refunded_sold_out',
        bookingId: booking._id.toString(),
        message: 'Hold expired and the event sold out; payment refunded',
      };
    }
    // Seats reclaimed — fall through and confirm.
  }

  /*
   * Guarded transition, so two concurrent deliveries of the same event cannot
   * both confirm and both bump the counters below.
   */
  const confirmed = await Booking.findOneAndUpdate(
    { _id: booking._id, bookingStatus: { $in: ['pending', 'expired'] } },
    {
      $set: {
        bookingStatus: 'confirmed',
        paymentStatus: 'paid',
        expiresAt: null,
      },
    },
    { new: true },
  );

  if (!confirmed) {
    // Another delivery won the race and already did the work.
    return { status: 'already_fulfilled', bookingId: booking._id.toString() };
  }

  await Promise.all([
    Payment.findOneAndUpdate(
      { stripePaymentIntentId: paymentIntentId },
      {
        $set: {
          status: 'succeeded',
          stripeChargeId: details.chargeId ?? null,
          method: details.method ?? null,
          transactionDate: new Date(),
        },
      },
      { upsert: false },
    ),
    Event.findByIdAndUpdate(confirmed.event, { $inc: { bookingCount: confirmed.quantity } }),
    confirmed.coupon ? Coupon.findByIdAndUpdate(confirmed.coupon, { $inc: { usedCount: 1 } }) : null,
  ]);

  await issueTicket(confirmed);

  return { status: 'fulfilled', bookingId: confirmed._id.toString() };
}

/**
 * Mints the QR token and emails the ticket.
 *
 * Never throws. The payment has already succeeded and the seats are held — a
 * mail outage must not turn a paid booking into a failed one. The ticket is
 * always downloadable from the dashboard regardless, and the token is
 * regenerated deterministically if it's ever missing.
 */
export async function issueTicket(booking) {
  try {
    const token = generateTicketToken(booking);

    // Stored so it can be revoked later if a ticket is ever reported stolen;
    // `select: false` plus the toJSON transform keep it out of API responses.
    await Booking.findByIdAndUpdate(booking._id, { $set: { qrToken: token } });

    const populated = await Booking.findById(booking._id)
      .populate('event', 'title date time venue location')
      .populate('user', 'name email');

    if (!populated?.user?.email) return { issued: false, reason: 'No recipient' };

    const qr = await generateQrBuffer(token, { width: 400 });
    await sendBookingConfirmationEmail(populated, populated.user, qr);

    return { issued: true };
  } catch (err) {
    console.error(`✖ Could not issue ticket for ${booking.ticketId}: ${err.message}`);
    return { issued: false, error: err.message };
  }
}

/**
 * Marks a payment failed and returns the seats.
 *
 * Called on payment_intent.payment_failed and payment_intent.canceled.
 */
export async function failBooking(paymentIntentId, reason = 'Payment failed') {
  const booking = await Booking.findOne({ paymentIntentId });

  if (!booking) {
    return { status: 'ignored', message: `No booking for intent ${paymentIntentId}` };
  }

  /*
   * A confirmed booking must never be undone by a late failure event. Stripe
   * can deliver events out of order, and a stale `payment_failed` arriving
   * after a successful retry would otherwise cancel a paid ticket.
   */
  if (booking.bookingStatus === 'confirmed') {
    return { status: 'ignored', message: 'Booking is already confirmed; ignoring failure event' };
  }

  const failed = await Booking.findOneAndUpdate(
    { _id: booking._id, bookingStatus: 'pending' },
    {
      $set: {
        bookingStatus: 'cancelled',
        paymentStatus: 'failed',
        cancellationReason: reason,
        cancelledAt: new Date(),
        expiresAt: null,
      },
    },
    { new: true },
  );

  if (!failed) {
    // Already cancelled or expired — the sweeper released the seats.
    return { status: 'already_handled', bookingId: booking._id.toString() };
  }

  await releaseSeats(failed.event, failed.quantity);

  await Payment.findOneAndUpdate(
    { stripePaymentIntentId: paymentIntentId },
    { $set: { status: 'failed', failureReason: reason } },
  );

  return { status: 'failed', bookingId: failed._id.toString() };
}

/**
 * Records a refund initiated from the Stripe dashboard.
 *
 * Refunds we trigger ourselves already update our records; this keeps them
 * in step when somebody refunds manually in Stripe.
 */
export async function recordRefund(paymentIntentId, amountRupees) {
  const payment = await Payment.findOne({ stripePaymentIntentId: paymentIntentId });
  if (!payment) return { status: 'ignored' };

  if (payment.status === 'refunded') return { status: 'already_refunded' };

  payment.status = 'refunded';
  payment.refundedAmount = amountRupees ?? payment.amount;
  payment.refundedAt = new Date();
  await payment.save();

  const booking = await Booking.findById(payment.booking);

  // A full refund also releases the seats; a partial one leaves the booking
  // standing, since the attendee is still coming.
  if (booking && payment.refundedAmount >= booking.totalAmount) {
    if (booking.bookingStatus === 'confirmed') {
      booking.bookingStatus = 'cancelled';
      booking.cancelledAt = new Date();
      booking.cancellationReason = 'Refunded';
      await booking.save();

      await releaseSeats(booking.event, booking.quantity);
      await Event.findByIdAndUpdate(booking.event, { $inc: { bookingCount: -booking.quantity } });
    }
    booking.paymentStatus = 'refunded';
    await booking.save();
  }

  return { status: 'refunded', bookingId: payment.booking.toString() };
}

/** Refunds a paid booking — used when a confirmed booking is cancelled. */
export async function refundBooking(booking) {
  if (booking.paymentStatus !== 'paid' || !booking.paymentIntentId) {
    return { refunded: false, reason: 'Nothing to refund' };
  }

  const result = await refundPayment(booking.paymentIntentId, booking.totalAmount);

  await Payment.findOneAndUpdate(
    { stripePaymentIntentId: booking.paymentIntentId },
    {
      $set: {
        status: 'refunded',
        refundedAmount: booking.totalAmount,
        refundedAt: new Date(),
      },
    },
  );

  await Booking.findByIdAndUpdate(booking._id, { $set: { paymentStatus: 'refunded' } });

  return result;
}
