import Event from '../models/Event.js';
import Booking from '../models/Booking.js';
import { cancelPaymentIntent } from './stripe.service.js';

/**
 * Seat inventory.
 *
 * Every change to availableSeats goes through this module, so the atomicity
 * argument lives in one place instead of being re-derived at each call site.
 */

/**
 * Atomically reserves seats.
 *
 * The naive version — read the event, check availability, then save — has a
 * race between the check and the write. Two people booking the last seat both
 * read availableSeats: 1, both pass the check, and both write 0. The event is
 * oversold and nothing in the data shows it happened.
 *
 * A single findOneAndUpdate makes the check part of the write: MongoDB matches
 * `availableSeats >= quantity` and decrements in one atomic operation, so
 * exactly one of the two concurrent requests matches a document.
 *
 * @returns {Promise<Event|null>} the updated event, or null if unavailable
 */
export function reserveSeats(eventId, quantity) {
  return Event.findOneAndUpdate(
    {
      _id: eventId,
      status: 'approved',
      availableSeats: { $gte: quantity },
    },
    { $inc: { availableSeats: -quantity } },
    { new: true },
  );
}

/**
 * Returns seats to the pool.
 *
 * Capped at totalSeats so a double-release — from a retry, or a cancel racing
 * the expiry sweeper — can't inflate capacity beyond what the venue holds.
 * The pipeline form lets the cap be evaluated server-side in one operation.
 */
export function releaseSeats(eventId, quantity) {
  return Event.findByIdAndUpdate(
    eventId,
    [
      {
        $set: {
          availableSeats: {
            $min: [{ $add: ['$availableSeats', quantity] }, '$totalSeats'],
          },
        },
      },
    ],
    { new: true },
  );
}

/**
 * Releases seats held by pending bookings whose hold has lapsed.
 *
 * Without this, every abandoned checkout permanently removes seats from sale.
 * Over a busy weekend an event silently "sells out" to people who never paid.
 *
 * Each booking is claimed with a guarded status transition, so two sweepers —
 * or a sweeper racing a user's own cancellation — cannot both release the
 * same seats.
 *
 * @returns {Promise<{released: number, seats: number}>}
 */
export async function releaseExpiredBookings() {
  const expired = await Booking.find({
    bookingStatus: 'pending',
    expiresAt: { $lt: new Date() },
  })
    .select('_id event quantity paymentIntentId')
    .lean();

  let released = 0;
  let seats = 0;

  for (const booking of expired) {
    // The transition itself is the lock: only the worker whose update matches
    // gets to release the seats.
    // eslint-disable-next-line no-await-in-loop
    const claimed = await Booking.findOneAndUpdate(
      { _id: booking._id, bookingStatus: 'pending' },
      {
        $set: {
          bookingStatus: 'expired',
          paymentStatus: 'failed',
          cancellationReason: 'Payment not completed in time',
        },
      },
    );

    if (!claimed) continue;

    // eslint-disable-next-line no-await-in-loop
    await releaseSeats(booking.event, booking.quantity);
    // eslint-disable-next-line no-await-in-loop
    if (booking.paymentIntentId) await cancelPaymentIntent(booking.paymentIntentId);

    released += 1;
    seats += booking.quantity;
  }

  if (released > 0) {
    console.log(`   seats         released ${seats} seat(s) from ${released} expired booking(s)`);
  }

  return { released, seats };
}

/**
 * Starts the background sweeper.
 *
 * `unref()` keeps the timer from holding the process open, so SIGTERM during
 * a Render deploy still shuts down promptly.
 */
export function startExpirySweeper({ intervalMs = 2 * 60 * 1000 } = {}) {
  const timer = setInterval(() => {
    releaseExpiredBookings().catch((err) =>
      console.error('Expiry sweeper failed:', err.message),
    );
  }, intervalMs);

  timer.unref();
  return timer;
}
