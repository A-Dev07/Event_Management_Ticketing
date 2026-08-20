import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { Spinner } from '@/components/Loader';
import { paymentService } from '@/services/user.service';
import { useApi } from '@/hooks/useApi';
import { formatAmount, formatDate } from '@/utils/format';

const STATUS_STYLE = {
  succeeded: 'bg-success-500/15 text-success-500',
  pending: 'bg-warning-500/15 text-warning-500',
  failed: 'bg-danger-500/15 text-danger-500',
  refunded: 'bg-info-500/15 text-info-500',
  cancelled: 'bg-slate-500/15 text-slate-500',
};

export default function PaymentHistory() {
  const [page, setPage] = useState(1);
  const { data, loading } = useApi(() => paymentService.listMine({ page, limit: 10 }), [page]);

  useEffect(() => { document.title = 'Payments — EventHub'; }, []);

  const payments = data?.payments ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl">Payment history</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Every transaction on your account.</p>
      </header>

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center"><Spinner size="lg" /></div>
      ) : payments.length === 0 ? (
        <EmptyState icon="💳" title="No payments yet" message="Your transactions will appear here." actionLabel="Browse events" actionTo="/events" />
      ) : (
        <>
          {/* Table on desktop; the same rows stack into cards on mobile. */}
          <div className="card overflow-x-auto p-0">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wider text-slate-400 dark:border-white/10">
                <tr>
                  <th className="px-5 py-3 font-medium">Event</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Ticket</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Amount</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {payments.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                    <td className="px-5 py-3">
                      {p.event ? (
                        <Link to={`/events/${p.event.slug ?? p.event._id}`} className="hover:text-brand-600 dark:hover:text-brand-400">
                          {p.event.title}
                        </Link>
                      ) : '—'}
                    </td>
                    <td className="px-5 py-3 text-slate-500 dark:text-slate-400">{formatDate(p.createdAt)}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-400">{p.booking?.ticketId ?? '—'}</td>
                    <td className="px-5 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[p.status] ?? ''}`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right font-medium">
                      {formatAmount(p.amount)}
                      {p.refundedAmount > 0 && (
                        <span className="block text-xs text-info-500">−{formatAmount(p.refundedAmount)} refunded</span>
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
