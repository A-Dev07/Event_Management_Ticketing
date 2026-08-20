import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FiDollarSign, FiUsers, FiCalendar, FiTag, FiClock,
  FiArrowRight, FiDownload, FiRefreshCw,
} from 'react-icons/fi';
import StatCard from '@/components/dashboard/StatCard';
import { RevenueChart, GrowthChart, BreakdownChart, NoChartData } from '@/components/charts/Charts';
import EmptyState from '@/components/EmptyState';
import { Spinner } from '@/components/Loader';
import { reportService } from '@/services/report.service';
import { useApi } from '@/hooks/useApi';
import { formatAmount } from '@/utils/format';

export default function AdminDashboard() {
  const { data, loading, error } = useApi(() => reportService.admin(), []);

  useEffect(() => { document.title = 'Admin dashboard — EventHub'; }, []);

  if (loading) return <div className="flex min-h-[40vh] items-center justify-center"><Spinner size="lg" /></div>;
  if (error) return <EmptyState icon="⚠️" title="Couldn’t load the dashboard" message={error} />;

  const { totals, monthlySales, userGrowth, topEvents, revenueByCategory, bookingsByStatus } = data;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl">Platform overview</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Across the last 12 months.</p>
        </div>

        <button type="button" onClick={() => reportService.exportCsv('payments')} className="btn-outline text-sm">
          <FiDownload className="size-4" aria-hidden="true" /> Export payments
        </button>
      </header>

      {totals.pendingEvents > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-warning-500/10 p-4 text-sm">
          <FiClock className="size-4 shrink-0 text-warning-500" aria-hidden="true" />
          <span>
            <strong>{totals.pendingEvents}</strong> event{totals.pendingEvents === 1 ? '' : 's'} waiting for approval.
          </span>
          <Link to="/admin/events" className="ml-auto text-brand-600 hover:underline dark:text-brand-400">
            Review now
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={FiDollarSign} label="Net revenue" value={formatAmount(totals.netRevenue)}
          sub={totals.refundedAmount > 0 ? `${formatAmount(totals.refundedAmount)} refunded` : 'no refunds'}
          tone="success" index={0}
        />
        <StatCard icon={FiTag} label="Tickets sold" value={totals.ticketsSold} sub={`${totals.bookings} bookings`} tone="brand" index={1} />
        <StatCard icon={FiUsers} label="Users" value={totals.users} sub={`${totals.organizers} organizers`} tone="info" index={2} />
        <StatCard icon={FiCalendar} label="Events" value={totals.events} sub={`${totals.approvedEvents} live`} tone="warning" index={3} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 text-lg">Revenue</h2>
          {monthlySales.length > 0 ? <RevenueChart data={monthlySales} /> : <NoChartData />}
        </section>

        <section className="card">
          <h2 className="mb-4 text-lg">User growth</h2>
          {userGrowth.length > 0 ? <GrowthChart data={userGrowth} /> : <NoChartData />}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 text-lg">Revenue by category</h2>
          {revenueByCategory.length > 0 ? <BreakdownChart data={revenueByCategory} /> : <NoChartData />}
        </section>

        <section className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg">Top events</h2>
            <Link to="/admin/events" className="inline-flex items-center gap-1 text-sm text-brand-600 hover:gap-2 dark:text-brand-400">
              All <FiArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          {topEvents.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">No sales yet.</p>
          ) : (
            <ul className="space-y-3">
              {topEvents.slice(0, 6).map((e, i) => (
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

      <section className="card">
        <h2 className="mb-4 text-lg">Bookings by outcome</h2>
        <div className="grid gap-4 sm:grid-cols-4">
          {['confirmed', 'pending', 'cancelled', 'expired'].map((s) => (
            <div key={s} className="text-center">
              <p className="text-2xl font-semibold">{bookingsByStatus[s] ?? 0}</p>
              <p className="text-xs capitalize text-slate-500 dark:text-slate-400">{s}</p>
            </div>
          ))}
        </div>

        {totals.refundCount > 0 && (
          <p className="mt-4 flex items-center justify-center gap-2 border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
            <FiRefreshCw className="size-3.5" aria-hidden="true" />
            {totals.refundCount} refund{totals.refundCount === 1 ? '' : 's'} totalling {formatAmount(totals.refundedAmount)}
          </p>
        )}
      </section>
    </div>
  );
}
