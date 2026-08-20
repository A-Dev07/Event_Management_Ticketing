import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiDownload, FiMail, FiCalendar, FiMapPin, FiCheckCircle, FiEye } from 'react-icons/fi';
import { ticketService } from '@/services/user.service';
import { Spinner } from '@/components/Loader';
import { formatDate, formatTime, formatAmount } from '@/utils/format';

/**
 * A confirmed booking, with its QR and download actions.
 *
 * The QR is fetched lazily on "Show QR" rather than with the list — loading
 * one image per ticket up front makes the page slow for anyone with a long
 * booking history, and most visits don't need any of them.
 */
export default function TicketCard({ booking }) {
  const [qr, setQr] = useState(null);
  const [loadingQr, setLoadingQr] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [resending, setResending] = useState(false);

  const event = booking.event ?? {};
  const usedUp = booking.checkedIn;

  const showQr = async () => {
    if (qr) { setQr(null); return; }

    setLoadingQr(true);
    try {
      const data = await ticketService.getQr(booking._id);
      setQr(data.qrDataUrl);
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not load the QR code');
    } finally {
      setLoadingQr(false);
    }
  };

  const download = async () => {
    setDownloading(true);
    try {
      await ticketService.downloadPdf(booking._id, booking.ticketId);
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not download the ticket');
    } finally {
      setDownloading(false);
    }
  };

  const resend = async () => {
    setResending(true);
    try {
      const res = await ticketService.resend(booking._id);
      toast.success(res.message || 'Ticket sent');
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not resend the ticket');
    } finally {
      setResending(false);
    }
  };

  return (
    <article className="card overflow-hidden p-0">
      <div className="flex flex-col sm:flex-row">
        {event.image && (
          <Link to={`/events/${event.slug ?? event._id}`} className="shrink-0 sm:w-44">
            <img src={event.image} alt="" className="h-32 w-full object-cover sm:h-full" />
          </Link>
        )}

        <div className="flex-1 p-5">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <Link
                to={`/events/${event.slug ?? event._id}`}
                className="line-clamp-1 text-lg font-semibold hover:text-brand-600 dark:hover:text-brand-400"
              >
                {event.title ?? 'Event'}
              </Link>
              <p className="mt-0.5 font-mono text-xs text-slate-400">{booking.ticketId}</p>
            </div>

            {usedUp ? (
              <span className="flex items-center gap-1.5 rounded-full bg-slate-500/15 px-2.5 py-1 text-xs font-medium text-slate-500">
                <FiCheckCircle className="size-3.5" aria-hidden="true" /> Used
              </span>
            ) : (
              <span className="rounded-full bg-success-500/15 px-2.5 py-1 text-xs font-medium text-success-500">
                Valid
              </span>
            )}
          </div>

          <div className="space-y-1.5 text-sm text-slate-500 dark:text-slate-400">
            <p className="flex items-center gap-2">
              <FiCalendar className="size-4 shrink-0" aria-hidden="true" />
              {formatDate(event.date)} · {formatTime(event.time)}
            </p>
            <p className="flex items-center gap-2">
              <FiMapPin className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{event.venue}, {event.location}</span>
            </p>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span><strong>{booking.quantity}</strong> ticket{booking.quantity === 1 ? '' : 's'}</span>
            <span className="font-semibold gradient-text">{formatAmount(booking.totalAmount)}</span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={showQr} className="btn-outline text-xs" disabled={loadingQr}>
              {loadingQr ? <Spinner size="sm" /> : <FiEye className="size-3.5" aria-hidden="true" />}
              {qr ? 'Hide QR' : 'Show QR'}
            </button>

            <button type="button" onClick={download} className="btn-outline text-xs" disabled={downloading}>
              {downloading ? <Spinner size="sm" /> : <FiDownload className="size-3.5" aria-hidden="true" />}
              PDF
            </button>

            <button type="button" onClick={resend} className="btn-ghost text-xs" disabled={resending}>
              {resending ? <Spinner size="sm" /> : <FiMail className="size-3.5" aria-hidden="true" />}
              Email it
            </button>
          </div>
        </div>
      </div>

      {qr && (
        <div className="border-t border-slate-200 bg-slate-50 p-5 text-center dark:border-white/10 dark:bg-white/5">
          <img src={qr} alt={`QR code for ticket ${booking.ticketId}`} className="mx-auto size-48 rounded-lg bg-white p-2" />
          <p className="mt-3 font-mono text-sm">{booking.ticketId}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {usedUp
              ? 'This ticket has already been scanned.'
              : 'Single-use — show this at the entrance.'}
          </p>
        </div>
      )}
    </article>
  );
}
