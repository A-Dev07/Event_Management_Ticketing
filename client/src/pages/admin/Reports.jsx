import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { FiDownload, FiFileText, FiCalendar, FiCreditCard } from 'react-icons/fi';
import { RevenueChart, GrowthChart, TicketsChart, BreakdownChart, NoChartData } from '@/components/charts/Charts';
import EmptyState from '@/components/EmptyState';
import { Spinner } from '@/components/Loader';
import { reportService } from '@/services/report.service';
import { useApi } from '@/hooks/useApi';
import { formatAmount } from '@/utils/format';

const EXPORTS = [
  { type: 'bookings', Icon: FiFileText, label: 'Bookings', body: 'Every confirmed booking with attendee contact details.' },
  { type: 'events', Icon: FiCalendar, label: 'Events', body: 'All events with capacity, sales and approval status.' },
  { type: 'payments', Icon: FiCreditCard, label: 'Payments', body: 'Full transaction log including refunds and Stripe references.' },
];

const RANGES = [
  { key: '30d', label: '30 days', days: 30 },
  { key: '90d', label: '90 days', days: 90 },
  { key: '1y', label: '12 months', days: 365 },
];

export default function AdminReports() {
  const [range, setRange] = useState('1y');
  const [downloading, setDownloading] = useState('');

  const { data, loading, error } = useApi(() => {
    const days = RANGES.find((r) => r.key === range).days;
    const from = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
    return reportService.admin({ from });
  }, [range]);

  useEffect(() => { document.title = 'Reports — EventHub'; }, []);

  const download = async (type) => {
    setDownloading(type);
    try {
      await reportService.exportCsv(type);
      toast.success(`${type} export downloaded`);
    } catch (err) {
      toast.error(err.friendlyMessage || 'Export failed');
    } finally {
      setDownloading('');
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl">Reports</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Platform analytics and data exports.</p>
        </div>

        <div className="flex gap-2">
          {RANGES.map((r) => (
            <button
              key={r.key} type="button" onClick={() => setRange(r.key)}
              className={range === r.key ? 'btn-primary text-xs' : 'btn-outline text-xs'}
            >
              {r.label}
            </button>
          ))}
        </div>
      </header>

      <section>
        <h2 className="mb-4 text-lg">Exports</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {EXPORTS.map(({ type, Icon, label, body }) => (
            <div key={type} className="card flex flex-col">
              <span className="mb-3 grid size-10 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-accent-500 text-white">
                <Icon className="size-4" aria-hidden="true" />
              </span>

              <h3 className="mb-1 font-medium">{label}</h3>
              <p className="mb-4 flex-1 text-xs text-slate-500 dark:text-slate-400">{body}</p>

              <button
                type="button" onClick={() => download(type)}
                disabled={downloading === type} className="btn-outline w-full text-xs"
              >
                {downloading === type
                  ? <Spinner size="sm" />
                  : <><FiDownload className="size-3.5" aria-hidden="true" /> Download CSV</>}
              </button>
            </div>
          ))}
        </div>

        <p className="mt-3 text-xs text-slate-400">
          Exports are capped at 5,000 rows and include a UTF-8 byte-order mark so Excel
          opens accented names correctly.
        </p>
      </section>

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center"><Spinner size="lg" /></div>
      ) : error ? (
        <EmptyState icon="⚠️" title="Couldn’t load analytics" message={error} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Gross revenue', formatAmount(data.totals.revenue)],
              ['Refunded', formatAmount(data.totals.refundedAmount)],
              ['Net revenue', formatAmount(data.totals.netRevenue)],
              ['Tickets sold', data.totals.ticketsSold],
            ].map(([label, value]) => (
              <div key={label} className="card">
                <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
                <p className="mt-1 text-2xl font-semibold">{value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="card">
              <h2 className="mb-4 text-lg">Revenue</h2>
              {data.monthlySales.length > 0 ? <RevenueChart data={data.monthlySales} /> : <NoChartData />}
            </section>

            <section className="card">
              <h2 className="mb-4 text-lg">Tickets sold</h2>
              {data.monthlySales.length > 0 ? <TicketsChart data={data.monthlySales} /> : <NoChartData />}
            </section>

            <section className="card">
              <h2 className="mb-4 text-lg">New users</h2>
              {data.userGrowth.length > 0 ? <GrowthChart data={data.userGrowth} /> : <NoChartData />}
            </section>

            <section className="card">
              <h2 className="mb-4 text-lg">Revenue by category</h2>
              {data.revenueByCategory.length > 0 ? <BreakdownChart data={data.revenueByCategory} /> : <NoChartData />}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
