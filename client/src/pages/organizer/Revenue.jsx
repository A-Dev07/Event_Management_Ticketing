import { useState, useEffect } from 'react';
import { FiDownload, FiDollarSign, FiTag, FiCheckCircle, FiCalendar } from 'react-icons/fi';
import StatCard from '@/components/dashboard/StatCard';
import { RevenueChart, TicketsChart, BreakdownChart, NoChartData } from '@/components/charts/Charts';
import EmptyState from '@/components/EmptyState';
import { Spinner } from '@/components/Loader';
import { reportService } from '@/services/report.service';
import { useApi } from '@/hooks/useApi';
import { formatAmount } from '@/utils/format';

/** Preset ranges cover the questions organizers actually ask. */
const RANGES = [
  { key: '30d', label: 'Last 30 days', days: 30 },
  { key: '90d', label: 'Last 90 days', days: 90 },
  { key: '1y', label: 'Last 12 months', days: 365 },
];

export default function Revenue() {
  const [range, setRange] = useState('1y');

  const { data, loading, error } = useApi(() => {
    const days = RANGES.find((r) => r.key === range).days;
    const from = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
    return reportService.organizer({ from });
  }, [range]);

  useEffect(() => { document.title = 'Revenue — EventHub'; }, []);

  if (loading) return <div className="flex min-h-[40vh] items-center justify-center"><Spinner size="lg" /></div>;
  if (error) return <EmptyState icon="⚠️" title="Couldn’t load the report" message={error} />;

  const { totals, monthlySales, categoryBreakdown, topEvents } = data;
  const attendance = totals.ticketsSold > 0 ? Math.round((totals.checkedIn / totals.ticketsSold) * 100) : 0;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl">Revenue report</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Sales across all your events.</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {RANGES.map((r) => (
            <button
              key={r.key} type="button" onClick={() => setRange(r.key)}
              className={range === r.key ? 'btn-primary text-xs' : 'btn-outline text-xs'}
            >
              {r.label}
            </button>
          ))}
          <button type="button" onClick={() => reportService.exportCsv('bookings')} className="btn-outline text-xs">
            <FiDownload className="size-3.5" aria-hidden="true" /> CSV
          </button>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={FiDollarSign} label="Revenue" value={formatAmount(totals.revenue)} tone="success" index={0} />
        <StatCard icon={FiTag} label="Tickets sold" value={totals.ticketsSold} tone="brand" index={1} />
        <StatCard icon={FiCalendar} label="Bookings" value={totals.bookings} tone="info" index={2} />
        <StatCard
          icon={FiCheckCircle} label="Attendance"
          value={`${attendance}%`}
          sub={`${totals.checkedIn} of ${totals.ticketsSold} scanned`}
          tone="warning" index={3}
        />
      </div>

      <section className="card">
        <h2 className="mb-4 text-lg">Revenue over time</h2>
        {monthlySales.length > 0 ? <RevenueChart data={monthlySales} height={320} /> : <NoChartData height={320} />}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 text-lg">Tickets per month</h2>
          {monthlySales.length > 0 ? <TicketsChart data={monthlySales} /> : <NoChartData />}
        </section>

        <section className="card">
          <h2 className="mb-4 text-lg">By category</h2>
          {categoryBreakdown.length > 0 ? <BreakdownChart data={categoryBreakdown} /> : <NoChartData />}
        </section>
      </div>

      <section className="card overflow-x-auto p-0">
        <h2 className="p-5 pb-3 text-lg">Event breakdown</h2>

        {topEvents.length === 0 ? (
          <p className="px-5 pb-8 text-center text-sm text-slate-400">No sales in this period.</p>
        ) : (
          <table className="w-full min-w-[520px] text-sm">
            <thead className="border-y border-slate-200 text-left text-xs uppercase tracking-wider text-slate-400 dark:border-white/10">
              <tr>
                <th className="px-5 py-3 font-medium">Event</th>
                <th className="px-5 py-3 font-medium">Sold</th>
                <th className="px-5 py-3 font-medium">Capacity</th>
                <th className="px-5 py-3 text-right font-medium">Revenue</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200 dark:divide-white/10">
              {topEvents.map((e) => (
                <tr key={e._id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                  <td className="px-5 py-3 font-medium">{e.title}</td>
                  <td className="px-5 py-3">{e.tickets}</td>
                  <td className="px-5 py-3 text-slate-500 dark:text-slate-400">
                    {e.totalSeats != null
                      ? `${e.totalSeats - e.availableSeats} / ${e.totalSeats}`
                      : '—'}
                  </td>
                  <td className="px-5 py-3 text-right font-semibold">{formatAmount(e.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
