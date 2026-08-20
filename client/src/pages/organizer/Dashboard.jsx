import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FiDollarSign, FiTag, FiCalendar, FiStar, FiPlusCircle,
  FiClock, FiArrowRight, FiDownload,
} from 'react-icons/fi';
import StatCard from '@/components/dashboard/StatCard';
import { RevenueChart, TicketsChart, BreakdownChart, NoChartData } from '@/components/charts/Charts';
import EmptyState from '@/components/EmptyState';
import { Spinner } from '@/components/Loader';
import { reportService } from '@/services/report.service';
import { useApi } from '@/hooks/useApi';
import { formatAmount } from '@/utils/format';

export default function OrganizerDashboard() {
  const { data, loading, error } = useApi(() => reportService.organizer(), []);

  useEffect(() => { document.title = 'Organizer dashboard — EventHub'; }, []);

  if (loading) {
    return <div className="flex min-h-[40vh] items-center justify-center"><Spinner size="lg" /></div>;
  }

  if (error) return <EmptyState icon="⚠️" title="Couldn’t load your dashboard" message={error} />;

  const { totals, monthlySales, topEvents, categoryBreakdown, statusBreakdown } = data;

  if (totals.events === 0) {
    return (
      <EmptyState
        icon="🎪"
        title="Let’s get your first event listed"
        message="Create an event and it goes live as soon as an admin approves it."
        actionLabel="Create an event"
        actionTo="/organizer/events/create"
      />
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl">Organizer dashboard</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Performance across your {totals.events} event{totals.events === 1 ? '' : 's'}.
          </p>
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={() => reportService.exportCsv('bookings')} className="btn-outline text-sm">
            <FiDownload className="size-4" aria-hidden="true" /> Export
          </button>
          <Link to="/organizer/events/create" className="btn-primary text-sm">
            <FiPlusCircle className="size-4" aria-hidden="true" /> New event
          </Link>
        </div>
      </header>

      {totals.pendingEvents > 0 && (
        <div className="flex items-center gap-3 rounded-xl bg-warning-500/10 p-4 text-sm">
          <FiClock className="size-4 shrink-0 text-warning-500" aria-hidden="true" />
          <span>
            <strong>{totals.pendingEvents}</strong> event{totals.pendingEvents === 1 ? '' : 's'} awaiting admin approval.
          </span>
          <Link to="/organizer/events" className="ml-auto text-brand-600 hover:underline dark:text-brand-400">View</Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={FiDollarSign} label="Revenue" value={formatAmount(totals.revenue)} tone="success" index={0} />
        <StatCard icon={FiTag} label="Tickets sold" value={totals.ticketsSold} sub={`${totals.bookings} bookings`} tone="brand" index={1} />
        <StatCard icon={FiCalendar} label="Events" value={totals.events} sub={`${totals.approvedEvents} live`} tone="info" index={2} />
        <StatCard icon={FiStar} label="Avg rating" value={totals.avgRating > 0 ? totals.avgRating : '—'} sub={totals.avgRating > 0 ? 'across rated events' : 'no reviews yet'} tone="warning" index={3} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 text-lg">Revenue over time</h2>
          {monthlySales.length > 0 ? <RevenueChart data={monthlySales} /> : <NoChartData />}
        </section>

        <section className="card">
          <h2 className="mb-4 text-lg">Tickets sold</h2>
          {monthlySales.length > 0 ? <TicketsChart data={monthlySales} /> : <NoChartData />}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 text-lg">Revenue by category</h2>
          {categoryBreakdown.length > 0 ? <BreakdownChart data={categoryBreakdown} /> : <NoChartData />}
        </section>

        <section className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg">Top events</h2>
            <Link to="/organizer/events" className="inline-flex items-center gap-1 text-sm text-brand-600 hover:gap-2 dark:text-brand-400">
              All <FiArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          {topEvents.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">No sales yet.</p>
          ) : (
            <ul className="space-y-3">
              {topEvents.map((e, i) => (
                <li key={e._id} className="flex items-center gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-500/15 text-xs font-semibold text-brand-600 dark:text-brand-400">
                    {i + 1}
                  </span>

                  <div className="min-w-0 flex-1">
                    <Link to={`/events/${e.slug}`} className="line-clamp-1 text-sm font-medium hover:text-brand-600 dark:hover:text-brand-400">
                      {e.title}
                    </Link>
                    <p className="text-xs text-slate-400">{e.tickets} tickets</p>
                  </div>

                  <span className="shrink-0 text-sm font-semibold">{formatAmount(e.revenue)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {Object.keys(statusBreakdown).length > 0 && (
        <section className="card">
          <h2 className="mb-4 text-lg">Booking outcomes</h2>
          <div className="grid gap-4 sm:grid-cols-4">
            {['confirmed', 'pending', 'cancelled', 'expired'].map((s) => (
              <div key={s} className="text-center">
                <p className="text-2xl font-semibold">{statusBreakdown[s] ?? 0}</p>
                <p className="text-xs capitalize text-slate-500 dark:text-slate-400">{s}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
