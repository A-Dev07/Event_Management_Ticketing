import { useState, useEffect, useMemo } from 'react';
import TicketCard from '@/components/TicketCard';
import EmptyState from '@/components/EmptyState';
import { Spinner } from '@/components/Loader';
import { bookingService } from '@/services/booking.service';
import { useApi } from '@/hooks/useApi';

const TABS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'all', label: 'All' },
];

export default function MyTickets() {
  const [tab, setTab] = useState('upcoming');
  const { data, loading } = useApi(() => bookingService.listMine({ status: 'confirmed', limit: 100 }), []);

  useEffect(() => { document.title = 'My tickets — EventHub'; }, []);

  const groups = useMemo(() => {
    const all = data?.bookings ?? [];
    const now = new Date();
    return {
      all,
      upcoming: all.filter((b) => new Date(b.event?.date) >= now),
      past: all.filter((b) => new Date(b.event?.date) < now),
    };
  }, [data]);

  const shown = groups[tab] ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl">My tickets</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Show the QR at the entrance, or download the PDF.
        </p>
      </header>

      <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/5" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`flex-1 rounded-lg px-4 py-2 text-sm transition-colors ${
              tab === t.key
                ? 'bg-white font-medium shadow-sm dark:bg-white/10'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            {t.label}
            <span className="ml-1.5 text-xs text-slate-400">{groups[t.key]?.length ?? 0}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center"><Spinner size="lg" /></div>
      ) : shown.length === 0 ? (
        <EmptyState
          icon="🎟️"
          title={tab === 'past' ? 'No past events' : 'No tickets yet'}
          message={tab === 'past'
            ? 'Events you’ve attended will be listed here.'
            : 'Book an event and your ticket appears here instantly.'}
          actionLabel="Browse events"
          actionTo="/events"
        />
      ) : (
        <div className="space-y-4">
          {shown.map((b) => <TicketCard key={b._id} booking={b} />)}
        </div>
      )}
    </div>
  );
}
