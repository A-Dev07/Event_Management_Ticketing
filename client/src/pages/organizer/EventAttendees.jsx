import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { FiArrowLeft, FiDownload, FiCheckCircle, FiUsers, FiDollarSign, FiTag } from 'react-icons/fi';
import StatCard from '@/components/dashboard/StatCard';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { Spinner } from '@/components/Loader';
import api from '@/services/api';
import { eventService } from '@/services/event.service';
import { reportService } from '@/services/report.service';
import { useApi } from '@/hooks/useApi';
import { formatAmount, formatDate, initials } from '@/utils/format';

export default function EventAttendees() {
  const { id } = useParams();
  const [page, setPage] = useState(1);

  const { data: event } = useApi(() => eventService.get(id), [id]);

  const { data, loading } = useApi(async () => {
    const res = await api.get(`/bookings/event/${id}`, { params: { page, limit: 20 } });
    return { bookings: res.data.data, meta: res.data.meta };
  }, [id, page]);

  useEffect(() => { document.title = 'Attendees — EventHub'; }, []);

  const stats = data?.meta?.stats ?? { tickets: 0, revenue: 0, checkedIn: 0 };
  const bookings = data?.bookings ?? [];

  return (
    <div className="space-y-6">
      <Link to="/organizer/events" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-600 dark:text-slate-400">
        <FiArrowLeft className="size-4" aria-hidden="true" /> Back to my events
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl">{event?.title ?? 'Attendees'}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {event ? `${formatDate(event.date)} · ${event.venue}` : 'Loading…'}
          </p>
        </div>

        <button type="button" onClick={() => reportService.exportCsv('bookings')} className="btn-outline text-sm">
          <FiDownload className="size-4" aria-hidden="true" /> Export CSV
        </button>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={FiTag} label="Tickets sold" value={stats.tickets} tone="brand" index={0} />
        <StatCard icon={FiDollarSign} label="Revenue" value={formatAmount(stats.revenue)} tone="success" index={1} />
        <StatCard
          icon={FiCheckCircle} label="Checked in"
          value={`${stats.checkedIn} / ${stats.tickets}`}
          sub={stats.tickets > 0 ? `${Math.round((stats.checkedIn / stats.tickets) * 100)}% attended` : undefined}
          tone="info" index={2}
        />
      </div>

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center"><Spinner size="lg" /></div>
      ) : bookings.length === 0 ? (
        <EmptyState icon="👥" title="No attendees yet" message="Confirmed bookings will appear here as tickets sell." />
      ) : (
        <>
          <div className="card overflow-x-auto p-0">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wider text-slate-400 dark:border-white/10">
                <tr>
                  <th className="px-5 py-3 font-medium">Attendee</th>
                  <th className="px-5 py-3 font-medium">Ticket</th>
                  <th className="px-5 py-3 font-medium">Qty</th>
                  <th className="px-5 py-3 font-medium">Amount</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {bookings.map((b) => (
                  <tr key={b._id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        {b.user?.avatar ? (
                          <img src={b.user.avatar} alt="" className="size-8 rounded-full object-cover" />
                        ) : (
                          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-600 to-accent-500 text-xs font-semibold text-white">
                            {initials(b.user?.name ?? '?')}
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-medium">{b.user?.name}</p>
                          <p className="truncate text-xs text-slate-400">{b.user?.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-400">{b.ticketId}</td>
                    <td className="px-5 py-3">{b.quantity}</td>
                    <td className="px-5 py-3">{formatAmount(b.totalAmount)}</td>
                    <td className="px-5 py-3">
                      {b.checkedIn ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-success-500/15 px-2 py-0.5 text-xs font-medium text-success-500">
                          <FiCheckCircle className="size-3" aria-hidden="true" /> Checked in
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-500/15 px-2 py-0.5 text-xs text-slate-500">Not yet</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination page={data.meta.page} totalPages={data.meta.totalPages} onChange={setPage} className="mt-8" />
        </>
      )}
    </div>
  );
}
