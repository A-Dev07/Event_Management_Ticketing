import { useState, useEffect } from 'react';
import EventCard from '@/components/EventCard';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { SkeletonGrid } from '@/components/Loader';
import { wishlistService } from '@/services/social.service';
import { useApi } from '@/hooks/useApi';

export default function Wishlist() {
  const [page, setPage] = useState(1);
  const { data, loading } = useApi(() => wishlistService.list({ page, limit: 12 }), [page]);

  useEffect(() => { document.title = 'Wishlist — EventHub'; }, []);

  const events = data?.events ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl">Wishlist</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Events you’ve saved for later.
        </p>
      </header>

      {loading ? (
        <SkeletonGrid count={6} />
      ) : events.length === 0 ? (
        <EmptyState
          icon="💜"
          title="Nothing saved yet"
          message="Tap the heart on any event to keep it here."
          actionLabel="Browse events"
          actionTo="/events"
        />
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {events.map((e, i) => <EventCard key={e._id} event={e} index={i} />)}
          </div>

          <Pagination page={data.meta.page} totalPages={data.meta.totalPages} onChange={setPage} className="mt-8" />
        </>
      )}
    </div>
  );
}
