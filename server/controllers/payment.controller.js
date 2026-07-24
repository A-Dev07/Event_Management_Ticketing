import Booking from '../models/Booking.js';
import Payment from '../models/Payment.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, paginated, parsePagination } from '../utils/ApiResponse.js';
import { constructWebhookEvent, createPaymentIntent, fromMinorUnits } from '../services/stripe.service.js';
import { fulfillBooking, failBooking, recordRefund } from '../services/payment.service.js';

/**
 * POST /api/payments/webhook   (Stripe only — never called by the frontend)
 *
 * This endpoint is the single source of truth for whether a booking is paid.
 * The browser's redirect after checkout proves nothing: the user can close
 * the tab, lose connectivity, or never be redirected at all — and the payment
 * still went through. Confirming here means the ticket is issued either way.
 *
 * Two rules govern the response code:
 *   • 2xx  — "handled, stop retrying". Also used for events we cannot ever
 *            act on, otherwise Stripe retries them for three days.
 *   • 5xx  — "transient failure, please retry". Used only for genuine
 *            infrastructure errors like a database outage.
 *
 * Returning 4xx for a bad signature is deliberate: it is not retryable, and
 * a flood of them is a signal worth alerting on.
 */
export const handleWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['stripe-signature'];

  if (!env.stripeEnabled || !env.STRIPE_WEBHOOK_SECRET) {
    // Refuse rather than accept unverifiable events. Without the secret we
    // cannot tell Stripe apart from anyone else who found this URL.
    return res.status(503).json({
      success: false,
      message: 'Stripe webhooks are not configured on this server',
      code: 'WEBHOOK_NOT_CONFIGURED',
    });
  }

  let event;

  try {
    // req.body is the raw Buffer — see the express.raw() mount in app.js.
    event = constructWebhookEvent(req.body, signature);
  } catch (err) {
    console.error(`✖ Webhook signature verification failed: ${err.message}`);
    return res.status(400).json({
      success: false,
      message: `Webhook signature verification failed: ${err.message}`,
      code: 'INVALID_SIGNATURE',
    });
  }

  const intent = event.data.object;
  let result;

  try {
    switch (event.type) {
      case 'payment_intent.succeeded':
        result = await fulfillBooking(intent.id, {
          chargeId: intent.latest_charge ?? null,
          method: intent.payment_method_types?.[0] ?? null,
        });
        break;

      case 'payment_intent.payment_failed':
        result = await failBooking(
          intent.id,
          intent.last_payment_error?.message || 'Payment failed',
        );
        break;

      case 'payment_intent.canceled':
        result = await failBooking(intent.id, 'Payment cancelled');
        break;

      case 'charge.refunded':
        result = await recordRefund(
          intent.payment_intent,
          fromMinorUnits(intent.amount_refunded),
        );
        break;

      default:
        // Stripe sends many event types; acknowledging unknown ones stops
        // pointless retries.
        result = { status: 'unhandled', message: event.type };
    }
  } catch (err) {
    /*
     * A genuine failure — the database was unreachable, say. Return 500 so
     * Stripe retries with backoff. Swallowing this would silently lose a
     * paid booking.
     */
    console.error(`✖ Webhook handler failed for ${event.type}:`, err);
    return res.status(500).json({ success: false, message: 'Handler failed, please retry' });
  }

  console.log(`   webhook       ${event.type} → ${result.status}${result.bookingId ? ` (${result.bookingId})` : ''}`);

  return res.status(200).json({ received: true, ...result });
});

/**
 * POST /api/payments/simulate   (development only)
 *
 * Drives the same fulfilment code the webhook uses, without Stripe.
 *
 * This exists because the whole payment path is otherwise untestable without
 * live keys and a tunnel — and an untested fulfilment path is exactly where
 * money goes missing. Blocked outright in production, and additionally only
 * available while Stripe is unconfigured, so it can never bypass a real
 * payment on a deployed server.
 */
export const simulatePayment = asyncHandler(async (req, res) => {
  if (env.isProd || env.stripeEnabled) {
    throw ApiError.notFound('Not found');
  }

  const { bookingId, outcome = 'succeeded' } = req.body;

  const booking = await Booking.findById(bookingId);
  if (!booking) throw ApiError.notFound('Booking not found');
  if (!booking.paymentIntentId) throw ApiError.badRequest('This booking has no payment to simulate');

  const result =
    outcome === 'succeeded'
      ? await fulfillBooking(booking.paymentIntentId, { method: 'card', chargeId: 'ch_stub' })
      : await failBooking(booking.paymentIntentId, 'Simulated failure');

  return ok(res, result, `Simulated payment ${outcome}`);
});

/**
 * POST /api/payments/create-intent
 *
 * Reopens payment for a booking whose first attempt failed or timed out.
 * Not needed for the happy path — POST /bookings already returns a
 * clientSecret.
 */
export const createIntent = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.body.bookingId).populate('event', 'title');
  if (!booking) throw ApiError.notFound('Booking not found');

  if (!booking.user.equals(req.user._id)) {
    throw ApiError.notFound('Booking not found');
  }

  if (booking.paymentStatus === 'paid') {
    throw ApiError.conflict('This booking is already paid', { code: 'ALREADY_PAID' });
  }

  if (['cancelled', 'expired'].includes(booking.bookingStatus)) {
    throw ApiError.conflict('This booking is no longer active. Please book again.', {
      code: 'BOOKING_INACTIVE',
    });
  }

  const intent = await createPaymentIntent(booking, { user: req.user, event: booking.event });

  booking.paymentIntentId = intent.paymentIntentId;
  await booking.save();

  // upsert: a retry creates a new intent, and the Payment row must follow it
  // or the webhook has nothing to reconcile against.
  await Payment.findOneAndUpdate(
    { booking: booking._id, status: { $in: ['pending', 'failed'] } },
    {
      $set: {
        stripePaymentIntentId: intent.paymentIntentId,
        amount: booking.totalAmount,
        status: 'pending',
        user: booking.user,
        event: booking.event._id ?? booking.event,
      },
    },
    { upsert: true, new: true },
  );

  return ok(res, { clientSecret: intent.clientSecret }, 'Payment reopened');
});

/** GET /api/payments/my */
export const getMyPayments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10 });

  const filter = { user: req.user._id };
  if (req.query.status) filter.status = req.query.status;

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate('event', 'title slug image date')
      .populate('booking', 'ticketId quantity bookingStatus')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Payment.countDocuments(filter),
  ]);

  return paginated(res, payments, { page, limit, total });
});

/** GET /api/payments   (admin) */
export const getAllPayments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });

  const filter = {};
  if (req.query.status) filter.status = req.query.status;

  const [payments, total, totals] = await Promise.all([
    Payment.find(filter)
      .populate('user', 'name email')
      .populate('event', 'title slug')
      .populate('booking', 'ticketId quantity')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Payment.countDocuments(filter),
    Payment.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$amount' } } },
    ]),
  ]);

  const summary = Object.fromEntries(
    totals.map((t) => [t._id, { count: t.count, amount: t.amount }]),
  );

  return res.status(200).json({
    success: true,
    data: payments,
    message: '',
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      summary,
      grossRevenue: summary.succeeded?.amount ?? 0,
      refunded: summary.refunded?.amount ?? 0,
    },
  });
});
