import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiXCircle, FiExternalLink, FiCreditCard } from 'react-icons/fi';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { Spinner } from '@/components/Loader';
import { bookingService } from '@/services/booking.service';
import { useApi } from '@/hooks/useApi';
import { formatAmount, formatDate, formatTime } from '@/utils/format';

const STATUS_STYLE = {
  confirmed: 'bg-success-500/15 text-success-500',
  pending: 'bg-warning-500/15 text-warning-500',
  cancelled: 'bg-danger-500/15 text-danger-500',
  expired: 'bg-slate-500/15 text-slate-500',
};

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'pending', label: 'Pending' },
  { value: 'cancelled', label: 'Cancelled' },
];

/** Cancellation is only allowed more than 24h before the event. */
const canCancel = (b) =>
  b.bookingStatus === 'confirmed' &&
  new Date(b.event?.date) - Date.now() > 24 * 60 * 60 * 1000;

export default function BookingHistory() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState(null);

  const { data, loading, refetch } = useApi(
    () => bookingService.listMine({ status: status || undefined, page, limit: 10 }),
    [status, page],
  );

  useEffect(() => { document.title = 'Booking history — EventHub'; }, []);

  const cancel = async (booking) => {
    // A blocking confirm is right here: cancellation is irreversible and
    // releases the seats immediately.
    if (!window.confirm(`Cancel your booking for "${booking.event?.title}"? This cannot be undone.`)) return;

    setCancelling(booking._id);
    try {
      const res = await bookingService.cancel(booking._id);
      toast.success(res.message || 'Booking cancelled');
      refetch();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not cancel this booking');
    } finally {
      setCancelling(null);
    }
  };

  const bookings = data?.bookings ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl">Booking history</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Everything you’ve booked.</p>
      </header>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => { setStatus(f.value); setPage(1); }}
            className={status === f.value ? 'btn-primary text-xs' : 'btn-outline text-xs'}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center"><Spinner size="lg" /></div>
      ) : bookings.length === 0 ? (
        <EmptyState
          icon="📋"
          title="No bookings here"
          message={status ? `You have no ${status} bookings.` : 'You haven’t booked anything yet.'}
          actionLabel="Browse events"
          actionTo="/events"
        />
      ) : (
        <>
          <div className="space-y-3">
            {bookings.map((b) => (
              <div key={b._id} className="card flex flex-wrap items-center gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/events/${b.event?.slug ?? b.event?._id}`}
                      className="font-medium hover:text-brand-600 dark:hover:text-brand-400"
                    >
                      {b.event?.title ?? 'Event'}
                    </Link>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[b.bookingStatus]}`}>
                      {b.bookingStatus}
                    </span>
                    {b.paymentStatus === 'refunded' && (
                      <span className="rounded-full bg-info-500/15 px-2 py-0.5 text-xs text-info-500">refunded</span>
                    )}
                  </div>

                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {formatDate(b.event?.date)} · {formatTime(b.event?.time)} · {b.quantity} ticket{b.quantity === 1 ? '' : 's'}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-slate-400">{b.ticketId}</p>
                </div>

                <div className="text-right">
                  <p className="font-semibold">{formatAmount(b.totalAmount)}</p>
                  {b.discount > 0 && (
                    <p className="text-xs text-success-500">saved {formatAmount(b.discount)}</p>
                  )}
                </div>

                <div className="flex gap-2">
                  {b.bookingStatus === 'pending' && (
                    <Link to={`/checkout/${b._id}`} className="btn-primary text-xs">
                      <FiCreditCard className="size-3.5" aria-hidden="true" /> Pay now
                    </Link>
                  )}

                  {b.bookingStatus === 'confirmed' && (
                    <Link to="/dashboard/tickets" className="btn-outline text-xs">
                      <FiExternalLink className="size-3.5" aria-hidden="true" /> Ticket
                    </Link>
                  )}

                  {canCancel(b) && (
                    <button
                      type="button"
                      onClick={() => cancel(b)}
                      disabled={cancelling === b._id}
                      className="btn-ghost text-xs text-danger-500"
                    >
                      {cancelling === b._id ? <Spinner size="sm" /> : <FiXCircle className="size-3.5" aria-hidden="true" />}
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Pagination page={data.meta.page} totalPages={data.meta.totalPages} onChange={setPage} className="mt-8" />
        </>
      )}
    </div>
  );
}
