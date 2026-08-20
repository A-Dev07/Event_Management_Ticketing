import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FiTag, FiCalendar, FiCreditCard, FiCheckCircle, FiArrowRight } from 'react-icons/fi';
import StatCard from '@/components/dashboard/StatCard';
import TicketCard from '@/components/TicketCard';
import EmptyState from '@/components/EmptyState';
import { Spinner } from '@/components/Loader';
import { bookingService } from '@/services/booking.service';
import { useApi } from '@/hooks/useApi';
import { useAuth } from '@/context/AuthContext';
import { formatAmount } from '@/utils/format';

export default function UserDashboard() {
  const { user } = useAuth();
  const { data, loading } = useApi(() => bookingService.listMine({ limit: 50 }), []);

  useEffect(() => { document.title = 'Dashboard — EventHub'; }, []);

  const bookings = useMemo(() => data?.bookings ?? [], [data]);

  const stats = useMemo(() => {
    const confirmed = bookings.filter((b) => b.bookingStatus === 'confirmed');
    const upcoming = confirmed.filter((b) => new Date(b.event?.date) > new Date() && !b.checkedIn);

    return {
      total: confirmed.length,
      tickets: confirmed.reduce((sum, b) => sum + b.quantity, 0),
      // Refunded bookings shouldn't count toward money spent.
      spent: confirmed
        .filter((b) => b.paymentStatus === 'paid')
        .reduce((sum, b) => sum + b.totalAmount, 0),
      upcoming,
    };
  }, [bookings]);

  if (loading) {
    return <div className="flex min-h-[40vh] items-center justify-center"><Spinner size="lg" /></div>;
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl">Hello, {user?.name?.split(' ')[0]}</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {stats.upcoming.length > 0
            ? `You have ${stats.upcoming.length} upcoming event${stats.upcoming.length === 1 ? '' : 's'}.`
            : 'Nothing on your calendar yet — go find something good.'}
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={FiCalendar} label="Bookings" value={stats.total} tone="brand" index={0} />
        <StatCard icon={FiTag} label="Tickets" value={stats.tickets} tone="info" index={1} />
        <StatCard icon={FiCheckCircle} label="Upcoming" value={stats.upcoming.length} tone="success" index={2} />
        <StatCard icon={FiCreditCard} label="Total spent" value={formatAmount(stats.spent)} tone="warning" index={3} />
      </div>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl">Upcoming tickets</h2>
          <Link to="/dashboard/tickets" className="inline-flex items-center gap-1 text-sm text-brand-600 hover:gap-2 dark:text-brand-400">
            All tickets <FiArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {stats.upcoming.length === 0 ? (
          <EmptyState
            icon="🎟️"
            title="No upcoming events"
            message="When you book something, your ticket shows up here."
            actionLabel="Browse events"
            actionTo="/events"
          />
        ) : (
          <div className="space-y-4">
            {stats.upcoming.slice(0, 3).map((b) => <TicketCard key={b._id} booking={b} />)}
          </div>
        )}
      </section>
    </div>
  );
}
