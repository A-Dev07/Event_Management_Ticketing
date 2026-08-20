import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiCheckCircle, FiClock, FiAlertTriangle, FiMail } from 'react-icons/fi';
import TicketCard from '@/components/TicketCard';
import { Spinner } from '@/components/Loader';
import EmptyState from '@/components/EmptyState';
import { bookingService } from '@/services/booking.service';

/** Give the webhook this long to land before offering a way out. */
const MAX_WAIT_MS = 45_000;
const POLL_MS = 2_000;

/**
 * Post-payment screen.
 *
 * The browser never decides whether a payment succeeded — the Stripe webhook
 * does, server-side. So this page polls the booking until the server says
 * confirmed. That's what makes the flow survive a closed tab, a dropped
 * connection, or a redirect that never happens.
 */
export default function BookingConfirmation() {
  const { bookingId } = useParams();

  const [booking, setBooking] = useState(null);
  const [state, setState] = useState('waiting'); // waiting | confirmed | failed | slow
  const startedAt = useRef(Date.now());

  useEffect(() => { document.title = 'Booking confirmation — EventHub'; }, []);

  useEffect(() => {
    let timer;
    let cancelled = false;

    const poll = async () => {
      try {
        const data = await bookingService.get(bookingId);
        if (cancelled) return;

        setBooking(data);

        if (data.bookingStatus === 'confirmed') { setState('confirmed'); return; }
        if (['cancelled', 'expired'].includes(data.bookingStatus)) { setState('failed'); return; }

        // Still pending. Render can be asleep on free tier, so keep waiting
        // but tell the user what's happening rather than spinning forever.
        if (Date.now() - startedAt.current > MAX_WAIT_MS) setState('slow');

        timer = setTimeout(poll, POLL_MS);
      } catch {
        if (!cancelled) timer = setTimeout(poll, POLL_MS * 2);
      }
    };

    poll();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [bookingId]);

  if (state === 'failed') {
    return (
      <EmptyState
        icon="⚠️"
        title="Payment didn’t go through"
        message={
          booking?.cancellationReason ||
          'Your booking was not completed and the seats have gone back on sale. You have not been charged.'
        }
        actionLabel="Try again"
        actionTo={`/events/${booking?.event?.slug ?? ''}`}
      />
    );
  }

  if (state === 'confirmed' && booking) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
          className="mb-8 text-center"
        >
          <FiCheckCircle className="mx-auto mb-4 size-16 text-success-500" aria-hidden="true" />
          <h1 className="text-3xl">You’re going!</h1>
          <p className="mt-2 text-slate-500 dark:text-slate-400">
            Your booking is confirmed and your ticket is on its way by email.
          </p>
        </motion.div>

        <TicketCard booking={booking} />

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/dashboard/tickets" className="btn-primary">My tickets</Link>
          <Link to="/events" className="btn-outline">Browse more events</Link>
        </div>

        <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-slate-400">
          <FiMail className="size-3.5" aria-hidden="true" />
          Didn’t get the email? Use “Email it” above, or check your spam folder.
        </p>
      </div>
    );
  }

  // Waiting on the webhook.
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <Spinner size="lg" />

      <h1 className="mt-6 text-2xl">Confirming your payment…</h1>

      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
        This usually takes a few seconds. Please don’t close this page.
      </p>

      {state === 'slow' && (
        <div className="mt-6 flex items-start gap-3 rounded-xl bg-warning-500/10 p-4 text-left text-sm">
          <FiClock className="mt-0.5 size-4 shrink-0 text-warning-500" aria-hidden="true" />
          <div>
            <p className="font-medium text-warning-500">Taking longer than usual</p>
            <p className="mt-1 text-slate-600 dark:text-slate-400">
              Your payment is safe — confirmation happens on our servers, so your
              ticket will arrive by email even if you leave this page.
            </p>
            <Link to="/dashboard/bookings" className="mt-3 inline-block text-brand-600 hover:underline dark:text-brand-400">
              Check your bookings instead →
            </Link>
          </div>
        </div>
      )}

      {booking && (
        <p className="mt-6 font-mono text-xs text-slate-400">Ref {booking.ticketId}</p>
      )}
    </div>
  );
}
