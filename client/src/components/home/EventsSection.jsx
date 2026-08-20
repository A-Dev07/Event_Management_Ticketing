import SectionHeading from '@/components/SectionHeading';
import EventCard from '@/components/EventCard';
import EmptyState from '@/components/EmptyState';
import { SkeletonGrid } from '@/components/Loader';
import { eventService } from '@/services/event.service';
import { useApi } from '@/hooks/useApi';

/**
 * A titled grid of events driven by API filters.
 *
 * Both "Upcoming" and "Featured" on the home page are this component with
 * different params, rather than two near-identical sections that drift apart.
 */
export default function EventsSection({
  eyebrow,
  title,
  subtitle,
  params,
  limit = 6,
  linkTo = '/events',
  linkLabel = 'View all',
  emptyMessage = 'Nothing scheduled here just yet — check back soon.',
  className = '',
}) {
  const { data, loading, error } = useApi(
    () => eventService.list({ ...params, limit }),
    // Serialised so a fresh object literal each render doesn't re-trigger.
    [JSON.stringify(params), limit],
  );

  const events = data?.events ?? [];

  return (
    <section className={`mx-auto max-w-7xl px-4 py-16 ${className}`}>
      <SectionHeading
        eyebrow={eyebrow}
        title={title}
        subtitle={subtitle}
        linkTo={linkTo}
        linkLabel={linkLabel}
      />

      {loading && <SkeletonGrid count={limit >= 6 ? 6 : limit} />}

      {!loading && error && (
        <EmptyState
          icon="⚠️"
          title="Couldn't load events"
          message={error}
        />
      )}

      {!loading && !error && events.length === 0 && (
        <EmptyState icon="📭" title="No events found" message={emptyMessage} />
      )}

      {!loading && !error && events.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event, i) => (
            <EventCard key={event._id} event={event} index={i} />
          ))}
        </div>
      )}
    </section>
  );
}
