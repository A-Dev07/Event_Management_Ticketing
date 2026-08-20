import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiEdit2, FiTrash2, FiUsers, FiPlusCircle, FiEye } from 'react-icons/fi';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { Spinner } from '@/components/Loader';
import { eventService } from '@/services/event.service';
import { useApi } from '@/hooks/useApi';
import { formatAmount, formatDate } from '@/utils/format';

const STATUS_STYLE = {
  approved: 'bg-success-500/15 text-success-500',
  pending: 'bg-warning-500/15 text-warning-500',
  rejected: 'bg-danger-500/15 text-danger-500',
};

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'approved', label: 'Live' },
  { value: 'pending', label: 'Pending' },
  { value: 'rejected', label: 'Rejected' },
];

export default function MyEvents() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState(null);

  const { data, loading, refetch } = useApi(
    () => eventService.listMine({ status: status || undefined, page, limit: 10 }),
    [status, page],
  );

  useEffect(() => { document.title = 'My events — EventHub'; }, []);

  const remove = async (event) => {
    if (!window.confirm(`Delete "${event.title}"? This cannot be undone.`)) return;

    setDeleting(event._id);
    try {
      await eventService.remove(event._id);
      toast.success('Event deleted');
      refetch();
    } catch (err) {
      // The API refuses while confirmed bookings exist — surface that reason.
      toast.error(err.friendlyMessage || 'Could not delete this event');
    } finally {
      setDeleting(null);
    }
  };

  const events = data?.events ?? [];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl">My events</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Create, edit and track your listings.</p>
        </div>
        <Link to="/organizer/events/create" className="btn-primary text-sm">
          <FiPlusCircle className="size-4" aria-hidden="true" /> New event
        </Link>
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
      ) : events.length === 0 ? (
        <EmptyState
          icon="🎪"
          title={status ? `No ${status} events` : 'No events yet'}
          message="Create your first event and start selling tickets."
          actionLabel="Create an event"
          actionTo="/organizer/events/create"
        />
      ) : (
        <>
          <div className="space-y-3">
            {events.map((e) => {
              const sold = e.totalSeats - e.availableSeats;
              const pct = Math.round((sold / e.totalSeats) * 100);

              return (
                <div key={e._id} className="card flex flex-wrap items-center gap-4">
                  {e.image && (
                    <img src={e.image} alt="" className="size-16 shrink-0 rounded-lg object-cover" />
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{e.title}</span>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[e.status]}`}>
                        {e.status === 'approved' ? 'live' : e.status}
                      </span>
                    </div>

                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      {formatDate(e.date)} · {e.venue}, {e.location} · {formatAmount(e.price)}
                    </p>

                    {e.status === 'rejected' && e.rejectionReason && (
                      <p className="mt-1 text-xs text-danger-500">Reason: {e.rejectionReason}</p>
                    )}

                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 w-32 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                        <div className="h-full rounded-full bg-gradient-to-r from-brand-600 to-accent-500" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs text-slate-400">{sold}/{e.totalSeats} sold</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link to={`/organizer/events/${e._id}/tickets`} className="btn-outline text-xs">
                      <FiUsers className="size-3.5" aria-hidden="true" /> Attendees
                    </Link>
                    {e.status === 'approved' && (
                      <Link to={`/events/${e.slug}`} className="btn-ghost text-xs">
                        <FiEye className="size-3.5" aria-hidden="true" /> View
                      </Link>
                    )}
                    <Link to={`/organizer/events/${e._id}/edit`} className="btn-ghost text-xs">
                      <FiEdit2 className="size-3.5" aria-hidden="true" /> Edit
                    </Link>
                    <button
                      type="button" onClick={() => remove(e)} disabled={deleting === e._id}
                      className="btn-ghost text-xs text-danger-500"
                    >
                      {deleting === e._id ? <Spinner size="sm" /> : <FiTrash2 className="size-3.5" aria-hidden="true" />}
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <Pagination page={data.meta.page} totalPages={data.meta.totalPages} onChange={setPage} className="mt-8" />
        </>
      )}
    </div>
  );
}
