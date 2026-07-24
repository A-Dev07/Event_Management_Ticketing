import Stripe from 'stripe';
import { env } from '../config/env.js';

/**
 * Stripe integration.
 *
 * PaymentIntent creation lives here (Module 5, so POST /bookings can return a
 * clientSecret as documented). Webhook verification and fulfilment land in
 * Module 6.
 *
 * With no secret key configured this runs in stub mode and returns a
 * recognisably fake clientSecret, so the booking flow is exercisable without
 * a Stripe account. Stub intents are never confirmable — nothing pretends a
 * payment succeeded.
 */

let client = null;

export function stripe() {
  if (!env.stripeEnabled) return null;
  if (!client) client = new Stripe(env.STRIPE_SECRET_KEY, { apiVersion: '2024-12-18.acacia' });
  return client;
}

/**
 * Stripe charges in the smallest currency unit; the rest of this API speaks
 * whole rupees. This function is the ONLY place that conversion happens —
 * see the pricing note in docs/API.md.
 */
export const toMinorUnits = (rupees) => Math.round(rupees * 100);
export const fromMinorUnits = (paise) => Math.round(paise / 100);

/**
 * Creates a PaymentIntent for a booking.
 *
 * @returns {Promise<{clientSecret: string, paymentIntentId: string, stubbed?: boolean}>}
 */
export async function createPaymentIntent(booking, { user, event } = {}) {
  if (!env.stripeEnabled) {
    return {
      clientSecret: `pi_stub_${booking._id}_secret_stub`,
      paymentIntentId: `pi_stub_${booking._id}`,
      stubbed: true,
    };
  }

  const intent = await stripe().paymentIntents.create({
    amount: toMinorUnits(booking.totalAmount),
    currency: env.CURRENCY,
    automatic_payment_methods: { enabled: true },
    /*
     * Metadata is how the webhook finds its way back to our records. Stripe
     * only tells us the intent id, so without this the fulfilment handler
     * has nothing to reconcile against.
     */
    metadata: {
      bookingId: booking._id.toString(),
      ticketId: booking.ticketId,
      userId: booking.user.toString(),
      eventId: booking.event.toString(),
      eventTitle: event?.title?.slice(0, 100) ?? '',
    },
    description: `EventHub — ${booking.quantity} ticket(s) for ${event?.title ?? 'event'}`,
    receipt_email: user?.email,
  });

  return { clientSecret: intent.client_secret, paymentIntentId: intent.id };
}

/**
 * Verifies a webhook signature and returns the parsed event.
 *
 * `rawBody` must be the untouched Buffer — Stripe signs the exact bytes, so
 * anything that has been through express.json() will fail verification with
 * "No signatures found matching the expected signature". That is why
 * app.js mounts express.raw() on this route *before* the JSON parser.
 *
 * Verification is not optional: the webhook endpoint is public, and without
 * it anyone could POST a fake `payment_intent.succeeded` and get free tickets.
 *
 * @throws if the signature is missing, malformed, or does not match
 */
export function constructWebhookEvent(rawBody, signature) {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw new Error('STRIPE_WEBHOOK_SECRET is not configured');
  }

  return stripe().webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
}

/**
 * Refunds a captured payment, in whole or in part.
 *
 * @param {string} paymentIntentId
 * @param {number} [amountRupees] omit to refund the full amount
 */
export async function refundPayment(paymentIntentId, amountRupees) {
  if (!env.stripeEnabled || !paymentIntentId || paymentIntentId.startsWith('pi_stub_')) {
    return { refunded: false, stubbed: true };
  }

  try {
    const refund = await stripe().refunds.create({
      payment_intent: paymentIntentId,
      ...(amountRupees != null ? { amount: toMinorUnits(amountRupees) } : {}),
      reason: 'requested_by_customer',
    });

    return { refunded: true, refundId: refund.id, amount: fromMinorUnits(refund.amount) };
  } catch (err) {
    console.error(`✖ Refund failed for ${paymentIntentId}: ${err.message}`);
    return { refunded: false, error: err.message };
  }
}

/**
 * Cancels an uncaptured PaymentIntent — used when a booking is abandoned or
 * cancelled before payment, so it doesn't linger in the Stripe dashboard.
 *
 * Never throws: failing to tidy up Stripe must not fail the cancellation the
 * user actually asked for.
 */
export async function cancelPaymentIntent(paymentIntentId) {
  if (!env.stripeEnabled || !paymentIntentId || paymentIntentId.startsWith('pi_stub_')) {
    return { cancelled: false, stubbed: true };
  }

  try {
    await stripe().paymentIntents.cancel(paymentIntentId);
    return { cancelled: true };
  } catch (err) {
    // Already succeeded or already cancelled — both are fine here.
    console.warn(`Stripe: could not cancel ${paymentIntentId}: ${err.message}`);
    return { cancelled: false, error: err.message };
  }
}
