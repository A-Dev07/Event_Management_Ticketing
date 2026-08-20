import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiMapPin, FiCalendar, FiClock } from 'react-icons/fi';
import WishlistButton from '@/components/WishlistButton';
import { formatPrice, formatDate, formatTime, relativeDay, truncate, seatStatus } from '@/utils/format';

const TONE = {
  danger: 'bg-danger-500/15 text-danger-500',
  warning: 'bg-warning-500/15 text-warning-500',
  success: 'bg-success-500/15 text-success-500',
};

/**
 * Event tile used by the home page, listing grid and dashboards.
 *
 * The whole card is one link rather than a card with a nested "View" button —
 * a single large target is easier to hit on touch, and it keeps the tab order
 * to one stop per card instead of three.
 */
export default function EventCard({ event, index = 0 }) {
  const seats = seatStatus(event.availableSeats, event.totalSeats);
  const soldOut = event.availableSeats === 0;

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      // Capped so the last card in a long list isn't left waiting seconds.
      transition={{ duration: 0.35, delay: Math.min(index * 0.05, 0.3) }}
    >
      <Link
        to={`/events/${event.slug || event._id}`}
        className="group card flex h-full flex-col gap-4 p-0 overflow-hidden transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[var(--shadow-glow)]"
      >
        <div className="relative aspect-video overflow-hidden bg-slate-200 dark:bg-white/5">
          {event.image ? (
            <img
              src={event.image}
              alt=""
              loading="lazy"
              className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex size-full items-center justify-center bg-acid/25 text-3xl">
              🎟️
            </div>
          )}

          <span className="absolute left-3 top-3 -rotate-2 border-2 border-ink bg-card px-2.5 py-1 text-xs font-bold uppercase text-ink">
            {relativeDay(event.date)}
          </span>

          {event.category?.name && (
            <span className="absolute right-3 top-3 rotate-2 border-2 border-ink bg-acid px-2.5 py-1 text-xs font-bold uppercase text-ink">
              {event.category.name}
            </span>
          )}

          {/* Sits above the card link; the button stops propagation itself. */}
          <span className="absolute bottom-3 right-3 grid size-9 place-items-center border-2 border-ink bg-card dark:bg-ink-900 dark:border-paper">
            <WishlistButton eventId={event._id} />
          </span>

          {soldOut && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60">
              <span className="rounded-lg border-2 border-white px-4 py-1.5 text-sm font-semibold uppercase tracking-wider text-white">
                Sold out
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-3 p-5 pt-1">
          <h3 className="line-clamp-2 text-lg font-semibold transition-colors group-hover:text-brand-600 dark:group-hover:text-brand-400">
            {event.title}
          </h3>

          <div className="space-y-1.5 text-sm text-slate-500 dark:text-slate-400">
            <p className="flex items-center gap-2">
              <FiCalendar className="size-4 shrink-0" aria-hidden="true" />
              {formatDate(event.date)}
              <FiClock className="ml-1 size-4 shrink-0" aria-hidden="true" />
              {formatTime(event.time)}
            </p>
            <p className="flex items-center gap-2">
              <FiMapPin className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{event.venue}, {event.location}</span>
            </p>
          </div>

          {event.description && (
            <p className="line-clamp-2 text-sm text-slate-500 dark:text-slate-400">
              {truncate(event.description, 100)}
            </p>
          )}

          {/* mt-auto pins this row to the bottom so prices line up across a
              row of cards with different title lengths. */}
          <div className="mt-auto flex items-center justify-between pt-3">
            <span className="text-lg font-semibold gradient-text">
              {formatPrice(event.price)}
            </span>
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${TONE[seats.tone]}`}>
              {seats.label}
            </span>
          </div>
        </div>
      </Link>
    </motion.article>
  );
}
