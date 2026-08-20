import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiCheck, FiX, FiEye, FiSearch, FiTrash2 } from 'react-icons/fi';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { Spinner } from '@/components/Loader';
import { eventService } from '@/services/event.service';
import { useApi } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import { formatAmount, formatDate } from '@/utils/format';

const STATUS_STYLE = {
  approved: 'bg-success-500/15 text-success-500',
  pending: 'bg-warning-500/15 text-warning-500',
  rejected: 'bg-danger-500/15 text-danger-500',
};

const FILTERS = [
  { value: 'pending', label: 'Awaiting approval' },
  { value: 'approved', label: 'Live' },
  { value: 'rejected', label: 'Rejected' },
  { value: '', label: 'All' },
];

export default function AdminEvents() {
  // Defaults to the approval queue — that's the job this page exists for.
  const [status, setStatus] = useState('pending');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(null);

  const debounced = useDebounce(search, 400);

  const { data, loading, refetch } = useApi(
    () => eventService.listAll({
      status: status || undefined,
      search: debounced || undefined,
      page,
      limit: 15,
    }),
    [status, debounced, page],
  );

  useEffect(() => { document.title = 'Event management — EventHub'; }, []);

  const approve = async (event) => {
    setBusy(event._id);
    try {
      await eventService.setStatus(event._id, 'approved');
      toast.success(`"${event.title}" is now live`);
      refetch();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not approve this event');
    } finally {
      setBusy(null);
    }
  };

  const reject = async (event) => {
    // The API requires a reason, and the organizer sees it — so ask for one
    // rather than sending a placeholder.
    const reason = window.prompt(`Why are you rejecting "${event.title}"?\n\nThe organizer will see this.`);
    if (reason === null) return;

    if (!reason.trim()) {
      toast.error('A reason is required to reject an event');
      return;
    }

    setBusy(event._id);
    try {
      await eventService.setStatus(event._id, 'rejected', reason.trim());
      toast.success('Event rejected');
      refetch();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not reject this event');
    } finally {
      setBusy(null);
    }
  };

  const remove = async (event) => {
    if (!window.confirm(`Delete "${event.title}"? This cannot be undone.`)) return;

    setBusy(event._id);
    try {
      await eventService.remove(event._id);
      toast.success('Event deleted');
      refetch();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not delete this event');
    } finally {
      setBusy(null);
    }
  };

  const events = data?.events ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl">Event management</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Approve submissions before they go on sale.
        </p>
      </header>

      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-0 flex-1">
          <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search events…" aria-label="Search events" className="input pl-10"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value} type="button"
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
          icon={status === 'pending' ? '✅' : '🎪'}
          title={status === 'pending' ? 'Nothing waiting for approval' : 'No events found'}
          message={status === 'pending' ? 'The queue is clear.' : 'Try a different filter.'}
        />
      ) : (
        <>
          <div className="space-y-3">
            {events.map((e) => (
              <div key={e._id} className="card flex flex-wrap items-center gap-4">
                {e.image && <img src={e.image} alt="" className="size-16 shrink-0 rounded-lg object-cover" />}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{e.title}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[e.status]}`}>
                      {e.status}
                    </span>
                    {e.category?.name && (
                      <span className="rounded-full bg-slate-500/10 px-2 py-0.5 text-xs text-slate-500">
                        {e.category.name}
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    by {e.organizer?.name ?? 'Unknown'} · {formatDate(e.date)} · {e.venue}, {e.location}
                  </p>

                  <p className="mt-0.5 text-xs text-slate-400">
                    {formatAmount(e.price)} · {e.totalSeats} seats · {e.totalSeats - e.availableSeats} sold
                  </p>

                  {e.status === 'rejected' && e.rejectionReason && (
                    <p className="mt-1 text-xs text-danger-500">Reason: {e.rejectionReason}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link to={`/events/${e.slug ?? e._id}`} className="btn-ghost text-xs">
                    <FiEye className="size-3.5" aria-hidden="true" /> Preview
                  </Link>

                  {e.status !== 'approved' && (
                    <button type="button" onClick={() => approve(e)} disabled={busy === e._id} className="btn-primary text-xs">
                      {busy === e._id ? <Spinner size="sm" className="border-white" /> : <FiCheck className="size-3.5" aria-hidden="true" />}
                      Approve
                    </button>
                  )}

                  {e.status !== 'rejected' && (
                    <button type="button" onClick={() => reject(e)} disabled={busy === e._id} className="btn-outline text-xs">
                      <FiX className="size-3.5" aria-hidden="true" /> Reject
                    </button>
                  )}

                  <button type="button" onClick={() => remove(e)} disabled={busy === e._id} className="btn-ghost text-xs text-danger-500">
                    <FiTrash2 className="size-3.5" aria-hidden="true" />
                  </button>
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
