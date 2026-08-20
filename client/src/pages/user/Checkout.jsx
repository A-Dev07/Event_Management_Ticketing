import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { toast } from 'react-toastify';
import { FiLock, FiClock, FiArrowLeft, FiAlertTriangle, FiZap } from 'react-icons/fi';
import { PageLoader, Spinner } from '@/components/Loader';
import EmptyState from '@/components/EmptyState';
import { bookingService } from '@/services/booking.service';
import { paymentService } from '@/services/user.service';
import { useApi } from '@/hooks/useApi';
import { formatAmount, formatDate, formatTime } from '@/utils/format';

const PUBLISHABLE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;

// loadStripe must be called once, outside the component — calling it per
// render re-downloads Stripe.js and remounts Elements on every keystroke.
const stripePromise = PUBLISHABLE_KEY ? loadStripe(PUBLISHABLE_KEY) : null;

/** Counts down the seat hold and tells the parent when it lapses. */
function HoldTimer({ expiresAt, onExpire }) {
  const [left, setLeft] = useState(() => Math.max(0, new Date(expiresAt) - Date.now()));

  useEffect(() => {
    const tick = setInterval(() => {
      const remaining = Math.max(0, new Date(expiresAt) - Date.now());
      setLeft(remaining);
      if (remaining === 0) onExpire?.();
    }, 1000);

    return () => clearInterval(tick);
  }, [expiresAt, onExpire]);

  const mins = Math.floor(left / 60000);
  const secs = Math.floor((left % 60000) / 1000);
  const urgent = left < 3 * 60 * 1000;

  return (
    <div
      className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm ${
        urgent ? 'bg-danger-500/10 text-danger-500' : 'bg-brand-500/10 text-brand-600 dark:text-brand-400'
      }`}
      role="timer"
      aria-live={urgent ? 'assertive' : 'off'}
    >
      <FiClock className="size-4" aria-hidden="true" />
      {left > 0
        ? <>Seats held for <strong>{mins}:{String(secs).padStart(2, '0')}</strong></>
        : <>Your seat hold has expired</>}
    </div>
  );
}

/** The real Stripe form. Only mounted when a publishable key is configured. */
function StripeForm({ booking, onDone }) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setSubmitting(true);
    setError('');

    const { error: stripeError } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/booking/${booking._id}/confirmation`,
      },
      // Stay on the page when no redirect is required, so we can send the
      // user to our own confirmation screen that polls for the webhook.
      redirect: 'if_required',
    });

    if (stripeError) {
      setError(stripeError.message);
      setSubmitting(false);
      return;
    }

    /*
     * Payment submitted — but NOT confirmed. Only the Stripe webhook confirms
     * a booking server-side, so we hand off to the confirmation page which
     * polls until it flips. Treating this as success would issue tickets for
     * payments that later fail.
     */
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <PaymentElement />

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger-500/10 p-3 text-sm text-danger-500">
          <FiAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      <button type="submit" disabled={!stripe || submitting} className="btn-primary w-full">
        {submitting
          ? <><Spinner size="sm" className="border-white" /> Processing…</>
          : <><FiLock className="size-4" aria-hidden="true" /> Pay {formatAmount(booking.totalAmount)}</>}
      </button>

      <p className="text-center text-xs text-slate-400">
        Payments are handled by Stripe. Your card details never reach our servers.
      </p>
    </form>
  );
}

/**
 * Stand-in for the Stripe form when no publishable key is configured.
 *
 * Deliberately loud about being a simulation — it drives the same server-side
 * fulfilment the webhook does, so the flow is genuinely exercised, but nobody
 * should mistake it for a real payment screen.
 */
function DevPaymentPanel({ booking, onDone }) {
  const [busy, setBusy] = useState('');

  const run = async (outcome) => {
    setBusy(outcome);
    try {
      await paymentService.simulate(booking._id, outcome);
      onDone();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Simulation failed');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-dashed border-warning-500/50 bg-warning-500/10 p-4">
        <FiZap className="mt-0.5 size-4 shrink-0 text-warning-500" aria-hidden="true" />
        <div className="text-sm">
          <p className="font-medium text-warning-500">Stripe isn’t configured</p>
          <p className="mt-1 text-slate-600 dark:text-slate-400">
            Add <code className="rounded bg-black/10 px-1">VITE_STRIPE_PUBLISHABLE_KEY</code> to
            see the real card form. These buttons drive the same server-side
            fulfilment the live webhook does.
          </p>
        </div>
      </div>

      <button type="button" onClick={() => run('succeeded')} disabled={Boolean(busy)} className="btn-primary w-full">
        {busy === 'succeeded'
          ? <><Spinner size="sm" className="border-white" /> Simulating…</>
          : <>Simulate successful payment — {formatAmount(booking.totalAmount)}</>}
      </button>

      <button type="button" onClick={() => run('failed')} disabled={Boolean(busy)} className="btn-outline w-full">
        {busy === 'failed' ? <Spinner size="sm" /> : 'Simulate failed payment'}
      </button>
    </div>
  );
}

export default function Checkout() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const [expired, setExpired] = useState(false);
  const [clientSecret, setClientSecret] = useState(null);

  const { data: booking, loading, error } = useApi(() => bookingService.get(bookingId), [bookingId]);

  useEffect(() => { document.title = 'Checkout — EventHub'; }, []);

  // Reopen payment so the page works on refresh, when the clientSecret from
  // the original booking response is long gone.
  useEffect(() => {
    if (!booking || booking.bookingStatus !== 'pending' || !PUBLISHABLE_KEY) return;
    paymentService.createIntent(booking._id).then(setClientSecret).catch(() => {});
  }, [booking]);

  const options = useMemo(
    () => (clientSecret ? { clientSecret, appearance: { theme: 'stripe' } } : null),
    [clientSecret],
  );

  if (loading) return <PageLoader label="Loading your booking" />;

  if (error || !booking) {
    return (
      <EmptyState
        icon="🎫" title="Booking not found"
        message="This booking may have expired or been cancelled."
        actionLabel="Browse events" actionTo="/events"
      />
    );
  }

  if (booking.bookingStatus === 'confirmed') {
    navigate(`/booking/${booking._id}/confirmation`, { replace: true });
    return <PageLoader label="Redirecting" />;
  }

  if (['cancelled', 'expired'].includes(booking.bookingStatus)) {
    return (
      <EmptyState
        icon="⌛" title="This booking is no longer active"
        message="Your seat hold expired or the booking was cancelled. The seats have gone back on sale — you can book again."
        actionLabel="Back to the event"
        actionTo={`/events/${booking.event?.slug ?? booking.event?._id ?? ''}`}
      />
    );
  }

  const event = booking.event ?? {};

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link to={`/events/${event.slug ?? event._id}`} className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-600 dark:text-slate-400">
        <FiArrowLeft className="size-4" aria-hidden="true" /> Back to the event
      </Link>

      <h1 className="mb-6 text-3xl">Complete your booking</h1>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="card">
            {booking.expiresAt && (
              <div className="mb-5">
                <HoldTimer expiresAt={booking.expiresAt} onExpire={() => setExpired(true)} />
              </div>
            )}

            {expired ? (
              <EmptyState
                icon="⌛" title="Seat hold expired"
                message="Your seats have returned to sale. Book again to try once more."
                actionLabel="Back to the event"
                actionTo={`/events/${event.slug ?? event._id}`}
              />
            ) : PUBLISHABLE_KEY ? (
              options ? (
                <Elements stripe={stripePromise} options={options}>
                  <StripeForm
                    booking={booking}
                    onDone={() => navigate(`/booking/${booking._id}/confirmation`)}
                  />
                </Elements>
              ) : (
                <div className="py-8 text-center"><Spinner size="lg" /></div>
              )
            ) : (
              <DevPaymentPanel
                booking={booking}
                onDone={() => navigate(`/booking/${booking._id}/confirmation`)}
              />
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="card sticky top-20">
            <h2 className="mb-4 text-lg">Order summary</h2>

            {event.image && (
              <img src={event.image} alt="" className="mb-4 h-32 w-full rounded-xl object-cover" />
            )}

            <p className="font-medium">{event.title}</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {formatDate(event.date)} · {formatTime(event.time)}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">{event.venue}, {event.location}</p>

            <dl className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-white/10">
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Tickets</dt>
                <dd>{booking.quantity}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Subtotal</dt>
                <dd>{formatAmount(booking.subtotal)}</dd>
              </div>
              {booking.discount > 0 && (
                <div className="flex justify-between text-success-500">
                  <dt>Discount ({booking.couponCode})</dt>
                  <dd>−{formatAmount(booking.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold dark:border-white/10">
                <dt>Total</dt>
                <dd className="gradient-text">{formatAmount(booking.totalAmount)}</dd>
              </div>
            </dl>

            <p className="mt-4 font-mono text-xs text-slate-400">Ref {booking.ticketId}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
