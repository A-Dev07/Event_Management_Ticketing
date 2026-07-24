import mongoose from 'mongoose';
import Booking, { HOLD_MINUTES } from '../models/Booking.js';
import Event from '../models/Event.js';
import Coupon from '../models/Coupon.js';
import Payment from '../models/Payment.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created, paginated, parsePagination } from '../utils/ApiResponse.js';
import { reserveSeats, releaseSeats, releaseExpiredBookings } from '../services/seat.service.js';
import { createPaymentIntent, cancelPaymentIntent } from '../services/stripe.service.js';
import { refundBooking, issueTicket } from '../services/payment.service.js';
import { generateTicketToken, verifyTicketToken, generateQrDataUrl } from '../services/qr.service.js';
import { streamTicketPdf } from '../services/pdf.service.js';

const EVENT_FIELDS = 'title slug image date time venue location price organizer';

/** Cancellation cut-off, matching the promise made on the event page. */
const CANCEL_WINDOW_HOURS = 24;

/**
 * POST /api/bookings
 *
 * Reserves seats and opens a payment. The booking is created `pending` and is
 * only confirmed by the Stripe webhook (Module 6) — never by the client.
 */
export const createBooking = asyncHandler(async (req, res) => {
  const { eventId, quantity, couponCode } = req.body;

  /*
   * Sweep lapsed holds first. If this event previously sold out to abandoned
   * checkouts, those seats come back before we tell this user it's full.
   */
  await releaseExpiredBookings();

  const event = await Event.findById(eventId);
  if (!event) throw ApiError.notFound('Event not found');

  if (event.status !== 'approved') {
    throw ApiError.badRequest('This event is not open for booking', { code: 'EVENT_NOT_APPROVED' });
  }

  if (new Date(event.date) < new Date()) {
    throw ApiError.badRequest('This event has already taken place', { code: 'EVENT_PAST' });
  }

  // An organizer booking their own event would distort their own sales
  // figures and lets them soak up inventory for free.
  if (event.organizer.equals(req.user._id)) {
    throw ApiError.badRequest('You cannot book your own event', { code: 'OWN_EVENT' });
  }

  const subtotal = event.price * quantity;

  // ── Coupon ────────────────────────────────────────────────
  let discount = 0;
  let coupon = null;

  if (couponCode) {
    coupon = await Coupon.findOne({ code: couponCode.toUpperCase() });
    if (!coupon) {
      throw ApiError.badRequest('That coupon code is not valid', { code: 'INVALID_COUPON' });
    }

    const result = coupon.computeDiscount(subtotal, event._id);
    if (!result.ok) throw ApiError.badRequest(result.reason, { code: 'COUPON_NOT_APPLICABLE' });

    // Per-user cap, counted across bookings that still stand.
    const usedByUser = await Booking.countDocuments({
      user: req.user._id,
      coupon: coupon._id,
      bookingStatus: { $in: ['pending', 'confirmed'] },
    });

    if (usedByUser >= coupon.perUserLimit) {
      throw ApiError.badRequest('You have already used this coupon', { code: 'COUPON_ALREADY_USED' });
    }

    discount = result.discount;
  }

  const totalAmount = subtotal - discount;

  // ── Reserve seats atomically ──────────────────────────────
  const reserved = await reserveSeats(event._id, quantity);

  if (!reserved) {
    // Re-read to report the real number rather than a stale one.
    const current = await Event.findById(eventId).select('availableSeats').lean();
    throw ApiError.conflict(
      current?.availableSeats > 0
        ? `Only ${current.availableSeats} seat(s) remain`
        : 'This event is sold out',
      {
        code: 'INSUFFICIENT_SEATS',
        errors: [{ field: 'quantity', message: `Only ${current?.availableSeats ?? 0} available` }],
      },
    );
  }

  /*
   * From here the seats are held. Any failure below must give them back,
   * or an error path quietly burns inventory.
   */
  let booking;

  try {
    booking = await Booking.create({
      user: req.user._id,
      event: event._id,
      quantity,
      unitPrice: event.price,
      subtotal,
      discount,
      totalAmount,
      coupon: coupon?._id ?? null,
      couponCode: coupon?.code ?? null,
      expiresAt: new Date(Date.now() + HOLD_MINUTES * 60 * 1000),
    });
  } catch (err) {
    await releaseSeats(event._id, quantity);
    throw err;
  }

  // ── Free events skip payment entirely ─────────────────────
  /*
   * A ₹0 total has nothing to charge. Sending it through Stripe would fail
   * (there is a minimum charge amount) and leave the user stuck on a
   * checkout page for a free ticket.
   */
  if (totalAmount === 0) {
    booking.bookingStatus = 'confirmed';
    booking.paymentStatus = 'paid';
    booking.expiresAt = null;
    await booking.save();

    await Promise.all([
      Event.findByIdAndUpdate(event._id, { $inc: { bookingCount: quantity } }),
      coupon ? Coupon.findByIdAndUpdate(coupon._id, { $inc: { usedCount: 1 } }) : null,
    ]);

    /*
     * Free bookings never reach the Stripe webhook, so the ticket has to be
     * issued here — otherwise they'd confirm with no QR and no email.
     */
    await issueTicket(booking);

    await booking.populate('event', EVENT_FIELDS);
    return created(
      res,
      { booking: booking.toJSON(), clientSecret: null, requiresPayment: false },
      'Booking confirmed — this event is free',
    );
  }

  // ── Paid: open a PaymentIntent ────────────────────────────
  let clientSecret = null;

  try {
    const intent = await createPaymentIntent(booking, { user: req.user, event });
    booking.paymentIntentId = intent.paymentIntentId;
    await booking.save();
    clientSecret = intent.clientSecret;

    await Payment.create({
      booking: booking._id,
      user: req.user._id,
      event: event._id,
      stripePaymentIntentId: intent.paymentIntentId,
      amount: totalAmount,
      status: 'pending',
    });
  } catch (err) {
    // Payment setup failed — hand the seats back immediately rather than
    // waiting out the 15-minute hold.
    await releaseSeats(event._id, quantity);
    await Booking.findByIdAndDelete(booking._id);
    throw ApiError.internal(`Could not start payment: ${err.message}`);
  }

  await booking.populate('event', EVENT_FIELDS);

  return created(
    res,
    {
      booking: booking.toJSON(),
      clientSecret,
      requiresPayment: true,
      expiresAt: booking.expiresAt,
    },
    `Seats held for ${HOLD_MINUTES} minutes — complete payment to confirm`,
  );
});

/**
 * GET /api/bookings/my
 */
export const getMyBookings = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10 });

  const filter = { user: req.user._id };
  if (req.query.status) filter.bookingStatus = req.query.status;

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate('event', EVENT_FIELDS)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean({ virtuals: true }),
    Booking.countDocuments(filter),
  ]);

  return paginated(res, bookings, { page, limit, total });
});

/**
 * GET /api/bookings/:id
 *
 * Readable by the booker, the event's organizer, and admins. The frontend
 * polls this after payment to see the webhook flip it to confirmed.
 */
export const getBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .populate('event', `${EVENT_FIELDS} organizer`)
    .populate('user', 'name email phone');

  if (!booking) throw ApiError.notFound('Booking not found');

  const isOwner = booking.user._id.equals(req.user._id);
  const isAdmin = req.user.role === 'admin';
  const isOrganizer = booking.event?.organizer?.equals(req.user._id);

  if (!isOwner && !isAdmin && !isOrganizer) {
    // 404 rather than 403 — confirming a booking exists is itself a leak.
    throw ApiError.notFound('Booking not found');
  }

  return ok(res, { booking: booking.toJSON() });
});

/**
 * DELETE /api/bookings/:id — cancel and release the seats.
 */
export const cancelBooking = asyncHandler(async (req, res) => {
  const existing = await Booking.findById(req.params.id).populate('event', 'date title');
  if (!existing) throw ApiError.notFound('Booking not found');

  const isOwner = existing.user.equals(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw ApiError.notFound('Booking not found');
  }

  if (['cancelled', 'expired'].includes(existing.bookingStatus)) {
    throw ApiError.conflict('This booking is already cancelled', { code: 'ALREADY_CANCELLED' });
  }

  // Admins can cancel late — for a cancelled event, or a support request.
  if (existing.bookingStatus === 'confirmed' && req.user.role !== 'admin') {
    const hoursUntil = (new Date(existing.event.date) - Date.now()) / 3_600_000;

    if (hoursUntil < CANCEL_WINDOW_HOURS) {
      throw ApiError.conflict(
        hoursUntil < 0
          ? 'This event has already taken place'
          : `Bookings can only be cancelled more than ${CANCEL_WINDOW_HOURS} hours before the event`,
        { code: 'CANCELLATION_WINDOW_CLOSED' },
      );
    }
  }

  /*
   * The guarded status transition is the lock. Two concurrent cancels — or a
   * cancel racing the expiry sweeper — mean only one update matches, so the
   * seats are released exactly once.
   */
  const booking = await Booking.findOneAndUpdate(
    { _id: existing._id, bookingStatus: { $in: ['pending', 'confirmed'] } },
    {
      $set: {
        bookingStatus: 'cancelled',
        cancelledAt: new Date(),
        cancellationReason: req.body?.reason || 'Cancelled by user',
        expiresAt: null,
      },
    },
    { new: true },
  );

  if (!booking) {
    throw ApiError.conflict('This booking is already cancelled', { code: 'ALREADY_CANCELLED' });
  }

  await releaseSeats(booking.event, booking.quantity);

  // Only confirmed bookings ever incremented these counters.
  if (existing.bookingStatus === 'confirmed') {
    await Event.findByIdAndUpdate(booking.event, { $inc: { bookingCount: -booking.quantity } });
    if (booking.coupon) await Coupon.findByIdAndUpdate(booking.coupon, { $inc: { usedCount: -1 } });
  }

  if (booking.paymentIntentId && booking.paymentStatus !== 'paid') {
    await cancelPaymentIntent(booking.paymentIntentId);
  }

  await Payment.updateMany(
    { booking: booking._id, status: { $in: ['pending', 'processing'] } },
    { $set: { status: 'cancelled' } },
  );

  /*
   * Refund a booking that was actually paid for.
   *
   * Deliberately not wrapped in the cancellation's success/failure: the seats
   * are already back and the booking is already cancelled. If Stripe is
   * unreachable the refund is reported as pending rather than rolling back a
   * cancellation the user asked for and has been told happened.
   */
  let refundMessage = 'Booking cancelled successfully';

  if (booking.paymentStatus === 'paid') {
    const refund = await refundBooking(booking);
    refundMessage = refund.refunded
      ? 'Booking cancelled and refunded. The money should appear within 5–10 working days.'
      : 'Booking cancelled. Your refund is being processed and will be confirmed by email.';
    // refundBooking writes via findByIdAndUpdate, so this in-memory document
    // is stale — mirror the change or the response reports the old status.
    booking.paymentStatus = 'refunded';
  }

  return ok(res, { booking: booking.toJSON() }, refundMessage);
});

/**
 * GET /api/bookings/event/:eventId — attendee list for the organizer.
 */
export const getEventBookings = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });

  const event = await Event.findById(req.params.eventId).select('organizer title');
  if (!event) throw ApiError.notFound('Event not found');

  if (req.user.role !== 'admin' && !event.organizer.equals(req.user._id)) {
    throw ApiError.forbidden('You can only view bookings for your own events');
  }

  const filter = { event: event._id };
  // Default to real attendees — pending holds aren't a guest list.
  filter.bookingStatus = req.query.status || 'confirmed';

  const [bookings, total, stats] = await Promise.all([
    Booking.find(filter)
      .populate('user', 'name email phone avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean({ virtuals: true }),
    Booking.countDocuments(filter),
    Booking.aggregate([
      { $match: { event: new mongoose.Types.ObjectId(event._id), bookingStatus: 'confirmed' } },
      {
        $group: {
          _id: null,
          tickets: { $sum: '$quantity' },
          revenue: { $sum: '$totalAmount' },
          checkedIn: { $sum: { $cond: ['$checkedIn', '$quantity', 0] } },
        },
      },
    ]),
  ]);

  return res.status(200).json({
    success: true,
    data: bookings,
    message: '',
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      stats: stats[0] ?? { tickets: 0, revenue: 0, checkedIn: 0 },
    },
  });
});

/**
 * GET /api/bookings/:id/ticket.pdf   (owner | organizer | admin)
 *
 * Streams the ticket. Returns PDF bytes, not JSON — the client must fetch it
 * as a blob.
 */
export const getTicketPdf = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .select('+qrToken')
    .populate('event', 'title date time venue location organizer')
    .populate('user', 'name email');

  if (!booking) throw ApiError.notFound('Booking not found');

  const isOwner = booking.user._id.equals(req.user._id);
  const isAdmin = req.user.role === 'admin';
  const isOrganizer = booking.event?.organizer?.equals(req.user._id);

  if (!isOwner && !isAdmin && !isOrganizer) throw ApiError.notFound('Booking not found');

  if (booking.bookingStatus !== 'confirmed') {
    throw ApiError.badRequest(
      `A ticket is only available once the booking is confirmed (this one is ${booking.bookingStatus})`,
      { code: 'NOT_CONFIRMED' },
    );
  }

  /*
   * Regenerate if missing. The token is deterministic, so a booking confirmed
   * before this module existed — or one whose email send failed — still gets
   * a working ticket rather than a 500.
   */
  const token = booking.qrToken || generateTicketToken(booking);
  if (!booking.qrToken) {
    await Booking.findByIdAndUpdate(booking._id, { $set: { qrToken: token } });
  }

  await streamTicketPdf(res, booking, token);
});

/**
 * GET /api/bookings/:id/qr   (owner | organizer | admin)
 *
 * The QR as a data URL, for showing the ticket on screen without downloading
 * the PDF.
 */
export const getTicketQr = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .select('+qrToken')
    .populate('event', 'title organizer');

  if (!booking) throw ApiError.notFound('Booking not found');

  const isOwner = booking.user.equals(req.user._id);
  const isAdmin = req.user.role === 'admin';
  const isOrganizer = booking.event?.organizer?.equals(req.user._id);

  if (!isOwner && !isAdmin && !isOrganizer) throw ApiError.notFound('Booking not found');

  if (booking.bookingStatus !== 'confirmed') {
    throw ApiError.badRequest('This booking is not confirmed', { code: 'NOT_CONFIRMED' });
  }

  const token = booking.qrToken || generateTicketToken(booking);
  if (!booking.qrToken) {
    await Booking.findByIdAndUpdate(booking._id, { $set: { qrToken: token } });
  }

  return ok(res, {
    qrDataUrl: await generateQrDataUrl(token),
    ticketId: booking.ticketId,
    checkedIn: booking.checkedIn,
  });
});

/**
 * POST /api/bookings/verify   (organizer | admin)
 *
 * Scans a ticket at the door and checks it in.
 *
 * Two independent checks: the signature proves the token was minted by this
 * server, and the database read proves the ticket is still valid. A perfectly
 * genuine signature on a cancelled or already-scanned ticket is still refused.
 */
export const verifyTicket = asyncHandler(async (req, res) => {
  const result = verifyTicketToken(req.body.token);

  if (!result.valid) {
    throw ApiError.badRequest(result.reason, { code: 'INVALID_TICKET' });
  }

  const booking = await Booking.findById(result.bookingId)
    .populate('event', 'title date organizer')
    .populate('user', 'name email');

  if (!booking) throw ApiError.badRequest('This ticket is not recognised', { code: 'INVALID_TICKET' });

  // Guards against a token minted for a different booking's event.
  if (booking.ticketId !== result.ticketId) {
    throw ApiError.badRequest('This ticket is not recognised', { code: 'INVALID_TICKET' });
  }

  // Only the event's own organizer may scan for it — otherwise any organizer
  // could check in attendees at somebody else's event.
  if (req.user.role !== 'admin' && !booking.event.organizer.equals(req.user._id)) {
    throw ApiError.forbidden('You can only scan tickets for your own events', {
      code: 'NOT_YOUR_EVENT',
    });
  }

  if (booking.bookingStatus !== 'confirmed') {
    throw ApiError.badRequest(
      booking.bookingStatus === 'cancelled'
        ? 'This booking was cancelled'
        : `This booking is ${booking.bookingStatus}, not confirmed`,
      { code: 'NOT_CONFIRMED' },
    );
  }

  /*
   * Atomic single-use check-in.
   *
   * The guard on `checkedIn: false` is what makes a screenshotted ticket
   * worthless: two people presenting the same QR at two gates simultaneously
   * means only one update matches, and the second is told it's already used.
   */
  const checkedIn = await Booking.findOneAndUpdate(
    { _id: booking._id, checkedIn: false },
    { $set: { checkedIn: true, checkedInAt: new Date() } },
    { new: true },
  );

  if (!checkedIn) {
    throw ApiError.conflict('This ticket has already been used', {
      code: 'ALREADY_CHECKED_IN',
      errors: [{
        field: 'token',
        message: `Checked in at ${new Date(booking.checkedInAt).toLocaleString('en-IN')}`,
      }],
    });
  }

  return ok(
    res,
    {
      valid: true,
      booking: {
        ticketId: checkedIn.ticketId,
        quantity: checkedIn.quantity,
        checkedInAt: checkedIn.checkedInAt,
        user: { name: booking.user.name, email: booking.user.email },
        event: { title: booking.event.title, date: booking.event.date },
      },
    },
    `Admitted — ${checkedIn.quantity} ticket(s) for ${booking.user.name}`,
  );
});

/**
 * POST /api/bookings/:id/resend   (owner | admin)
 *
 * Re-sends the confirmation email — for a lost ticket or a failed first send.
 */
export const resendTicket = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw ApiError.notFound('Booking not found');

  if (!booking.user.equals(req.user._id) && req.user.role !== 'admin') {
    throw ApiError.notFound('Booking not found');
  }

  if (booking.bookingStatus !== 'confirmed') {
    throw ApiError.badRequest('Only confirmed bookings have a ticket', { code: 'NOT_CONFIRMED' });
  }

  const result = await issueTicket(booking);

  return ok(res, result, result.issued
    ? 'Ticket sent — check your inbox'
    : 'Could not send the email just now. You can still download the PDF.');
});
