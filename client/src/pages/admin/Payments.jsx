import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiDownload, FiDollarSign, FiRefreshCw, FiXCircle } from 'react-icons/fi';
import StatCard from '@/components/dashboard/StatCard';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { Spinner } from '@/components/Loader';
import { paymentService } from '@/services/user.service';
import { reportService } from '@/services/report.service';
import { useApi } from '@/hooks/useApi';
import { formatAmount, formatDate } from '@/utils/format';

const STATUS_STYLE = {
  succeeded: 'bg-success-500/15 text-success-500',
  pending: 'bg-warning-500/15 text-warning-500',
  failed: 'bg-danger-500/15 text-danger-500',
  refunded: 'bg-info-500/15 text-info-500',
  cancelled: 'bg-slate-500/15 text-slate-500',
};

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'succeeded', label: 'Succeeded' },
  { value: 'pending', label: 'Pending' },
  { value: 'failed', label: 'Failed' },
  { value: 'refunded', label: 'Refunded' },
];

export default function AdminPayments() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const { data, loading } = useApi(
    () => paymentService.listAll({ status: status || undefined, page, limit: 20 }),
    [status, page],
  );

  useEffect(() => { document.title = 'Payments — EventHub'; }, []);

  const payments = data?.payments ?? [];
  const meta = data?.meta;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl">Payments</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Every transaction on the platform.</p>
        </div>

        <button type="button" onClick={() => reportService.exportCsv('payments')} className="btn-outline text-sm">
          <FiDownload className="size-4" aria-hidden="true" /> Export CSV
        </button>
      </header>

      {meta && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard icon={FiDollarSign} label="Gross revenue" value={formatAmount(meta.grossRevenue)} tone="success" index={0} />
          <StatCard icon={FiRefreshCw} label="Refunded" value={formatAmount(meta.refunded)} tone="info" index={1} />
          <StatCard
            icon={FiXCircle} label="Failed"
            value={meta.summary?.failed?.count ?? 0}
            sub={meta.summary?.failed ? formatAmount(meta.summary.failed.amount) : undefined}
            tone="danger" index={2}
          />
        </div>
      )}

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
      ) : payments.length === 0 ? (
        <EmptyState icon="💳" title="No payments" message="Transactions will appear here as tickets sell." />
      ) : (
        <>
          <div className="card overflow-x-auto p-0">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wider text-slate-400 dark:border-white/10">
                <tr>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Customer</th>
                  <th className="px-5 py-3 font-medium">Event</th>
                  <th className="px-5 py-3 font-medium">Ticket</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Amount</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {payments.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                    <td className="px-5 py-3 text-slate-500 dark:text-slate-400">{formatDate(p.createdAt)}</td>

                    <td className="px-5 py-3">
                      <p className="font-medium">{p.user?.name ?? '—'}</p>
                      <p className="text-xs text-slate-400">{p.user?.email}</p>
                    </td>

                    <td className="px-5 py-3">
                      {p.event ? (
                        <Link to={`/events/${p.event.slug ?? p.event._id}`} className="hover:text-brand-600 dark:hover:text-brand-400">
                          {p.event.title}
                        </Link>
                      ) : '—'}
                    </td>

                    <td className="px-5 py-3 font-mono text-xs text-slate-400">{p.booking?.ticketId ?? '—'}</td>

                    <td className="px-5 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[p.status] ?? ''}`}>
                        {p.status}
                      </span>
                    </td>

                    <td className="px-5 py-3 text-right font-medium">
                      {formatAmount(p.amount)}
                      {p.refundedAmount > 0 && (
                        <span className="block text-xs text-info-500">−{formatAmount(p.refundedAmount)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination page={meta.page} totalPages={meta.totalPages} onChange={setPage} className="mt-8" />
        </>
      )}
    </div>
  );
}
