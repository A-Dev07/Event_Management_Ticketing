import { useState, useEffect, lazy, Suspense } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  FiCalendar, FiClock, FiMapPin, FiUsers, FiStar, FiShare2,
  FiMinus, FiPlus, FiArrowLeft, FiCheck, FiAlertCircle,
} from 'react-icons/fi';
import { PageLoader, Spinner } from '@/components/Loader';
import Reviews from '@/components/Reviews';
import WishlistButton from '@/components/WishlistButton';
import EmptyState from '@/components/EmptyState';
import { eventService } from '@/services/event.service';
import { bookingService } from '@/services/booking.service';
import { useApi } from '@/hooks/useApi';
import { useAuth } from '@/context/AuthContext';
import {
  formatPrice, formatAmount, formatDateLong, formatTime,
  relativeDay, seatStatus, initials,
} from '@/utils/format';

/**
 * Leaflet plus react-leaflet is ~175KB, and this is the only page that uses
 * it. Loading it lazily keeps it out of the bundle for everyone who never
 * opens an event — which is most of the traffic to the home and listing pages.
 */
const EventMap = lazy(() => import('@/components/EventMap'));

/** Most venues cap a single order; also stops a typo reserving 500 seats. */
const MAX_PER_ORDER = 10;

export default function EventDetails() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [quantity, setQuantity] = useState(1);
  const [booking, setBooking] = useState(false);

  const { data: event, loading, error } = useApi(
    () => eventService.get(idOrSlug),
    [idOrSlug],
  );

  /*
   * Only people with a confirmed booking may review, so the form is gated on
   * the same condition the API enforces — showing it to everyone would mean
   * writing a review and then being refused.
   */
  const { data: myBookings } = useApi(
    () => (user ? bookingService.listMine({ status: 'confirmed', limit: 100 }) : Promise.resolve(null)),
    [user?._id],
  );

  const hasBooked = Boolean(
    event && myBookings?.bookings?.some((b) => (b.event?._id ?? b.event) === event._id),
  );

  useEffect(() => {
    if (event) document.title = `${event.title} — EventHub`;
  }, [event]);

  if (loading) return <PageLoader label="Loading event" />;

  if (error || !event) {
    return (
      <EmptyState
        icon="🎫"
        title="Event not found"
        message="This event may have been removed, or the link is incorrect."
        actionLabel="Browse all events"
        actionTo="/events"
      />
    );
  }

  const seats = seatStatus(event.availableSeats, event.totalSeats);
  const soldOut = event.availableSeats === 0;
  const isPast = new Date(event.date) < new Date();
  const maxQty = Math.min(MAX_PER_ORDER, event.availableSeats);
  const subtotal = event.price * quantity;

  const share = async () => {
    const url = window.location.href;

    // navigator.share only exists on mobile/HTTPS; fall back to the clipboard.
    if (navigator.share) {
      try {
        await navigator.share({ title: event.title, url });
        return;
      } catch {
        // User dismissed the share sheet — not an error worth reporting.
        return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied to clipboard');
    } catch {
      toast.error('Could not copy the link');
    }
  };

  const book = async () => {
    if (!user) {
      // Remember where they were so login can bring them straight back.
      navigate('/login', { state: { from: location } });
      return;
    }

    setBooking(true);
    try {
      const result = await bookingService.create({ eventId: event._id, quantity });
      navigate(`/checkout/${result.booking._id}`);
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not start your booking');
    } finally {
      setBooking(false);
    }
  };

  return (
    <div>
      {/* ── Banner ── */}
      <div className="relative h-[280px] w-full overflow-hidden bg-slate-200 sm:h-[380px] dark:bg-white/5">
        {event.image ? (
          <img src={event.image} alt="" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center bg-acid/30 text-6xl">
            🎟️
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-4 pb-8">
          <Link
            to="/events"
            className="mb-4 inline-flex items-center gap-1.5 text-sm text-white/80 transition-colors hover:text-white"
          >
            <FiArrowLeft className="size-4" aria-hidden="true" /> Back to events
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {event.category?.name && (
              <span className="rounded-full bg-gradient-to-r from-brand-600 to-accent-500 px-3 py-1 text-xs font-medium text-white">
                {event.category.name}
              </span>
            )}
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-medium text-white backdrop-blur">
              {relativeDay(event.date)}
            </span>
            {event.isFeatured && (
              <span className="rounded-full bg-warning-500/90 px-3 py-1 text-xs font-medium text-white">
                Featured
              </span>
            )}
          </div>

          <h1 className="mt-3 max-w-3xl text-3xl text-white sm:text-4xl lg:text-5xl">
            {event.title}
          </h1>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-10">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* ── Main column ── */}
          <div className="space-y-8 lg:col-span-2">
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { Icon: FiCalendar, label: 'Date', value: formatDateLong(event.date) },
                { Icon: FiClock, label: 'Time', value: formatTime(event.time) },
                { Icon: FiUsers, label: 'Availability', value: seats.label },
              ].map(({ Icon, label, value }) => (
                <div key={label} className="card flex items-start gap-3 p-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-500/15 text-brand-600 dark:text-brand-400">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
                    <p className="truncate text-sm font-medium">{value}</p>
                  </div>
                </div>
              ))}
            </div>

            <section>
              <h2 className="mb-3 text-2xl">About this event</h2>
              <p className="whitespace-pre-line leading-relaxed text-slate-600 dark:text-slate-300">
                {event.description}
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl">Location</h2>
              <div className="card mb-4 flex items-start gap-3">
                <FiMapPin className="mt-0.5 size-5 shrink-0 text-brand-500" aria-hidden="true" />
                <div>
                  <p className="font-medium">{event.venue}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{event.location}</p>
                </div>
              </div>

              {/* Reserves the map's height while the chunk loads, so the
                  page doesn't jump once it appears. */}
              <Suspense fallback={<div className="skeleton h-[320px] w-full rounded-2xl" />}>
                <EventMap
                  lat={event.coordinates?.lat}
                  lng={event.coordinates?.lng}
                  title={event.title}
                  venue={event.venue}
                />
              </Suspense>
            </section>

            <section>
              <h2 className="mb-3 text-2xl">Organizer</h2>
              <div className="card flex items-center gap-4">
                {event.organizer?.avatar ? (
                  <img src={event.organizer.avatar} alt="" className="size-12 rounded-full object-cover" />
                ) : (
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-600 to-accent-500 font-semibold text-white">
                    {initials(event.organizer?.name || '?')}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="font-medium">{event.organizer?.name}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Event organizer</p>
                </div>
              </div>
            </section>

            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-2xl">Reviews</h2>
                {event.reviewCount > 0 && (
                  <span className="flex items-center gap-1.5 text-sm">
                    <FiStar className="size-4 fill-warning-500 text-warning-500" aria-hidden="true" />
                    <strong>{event.avgRating.toFixed(1)}</strong>
                    <span className="text-slate-500 dark:text-slate-400">
                      ({event.reviewCount})
                    </span>
                  </span>
                )}
              </div>

              <Reviews eventId={event._id} canReview={hasBooked} />
            </section>
          </div>

          {/* ── Booking panel ── */}
          <div className="lg:col-span-1">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="card sticky top-20"
            >
              <div className="mb-5 flex items-end justify-between">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Price per ticket</p>
                  <p className="text-3xl font-semibold gradient-text">{formatPrice(event.price)}</p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                    seats.tone === 'danger'
                      ? 'bg-danger-500/15 text-danger-500'
                      : seats.tone === 'warning'
                        ? 'bg-warning-500/15 text-warning-500'
                        : 'bg-success-500/15 text-success-500'
                  }`}
                >
                  {seats.label}
                </span>
              </div>

              {/* Availability bar — a number alone doesn't convey scarcity. */}
              <div className="mb-5">
                <div className="mb-1.5 flex justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{event.totalSeats - event.availableSeats} booked</span>
                  <span>{event.totalSeats} total</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-brand-600 to-accent-500 transition-all"
                    style={{
                      width: `${((event.totalSeats - event.availableSeats) / event.totalSeats) * 100}%`,
                    }}
                  />
                </div>
              </div>

              {isPast ? (
                <div className="flex items-center gap-2 rounded-xl bg-slate-100 p-4 text-sm text-slate-500 dark:bg-white/5 dark:text-slate-400">
                  <FiAlertCircle className="size-4 shrink-0" aria-hidden="true" />
                  This event has already taken place.
                </div>
              ) : soldOut ? (
                <div className="flex items-center gap-2 rounded-xl bg-danger-500/10 p-4 text-sm text-danger-500">
                  <FiAlertCircle className="size-4 shrink-0" aria-hidden="true" />
                  This event is sold out.
                </div>
              ) : (
                <>
                  <div className="mb-4">
                    <span className="label">Tickets</span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        disabled={quantity <= 1}
                        className="btn-outline size-10 p-0"
                        aria-label="Decrease quantity"
                      >
                        <FiMinus className="size-4" />
                      </button>

                      <span className="min-w-10 text-center text-lg font-semibold" aria-live="polite">
                        {quantity}
                      </span>

                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                        disabled={quantity >= maxQty}
                        className="btn-outline size-10 p-0"
                        aria-label="Increase quantity"
                      >
                        <FiPlus className="size-4" />
                      </button>

                      <span className="ml-auto text-xs text-slate-400">max {maxQty}</span>
                    </div>
                  </div>

                  <dl className="mb-5 space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-white/10">
                    <div className="flex justify-between">
                      <dt className="text-slate-500 dark:text-slate-400">
                        {formatPrice(event.price)} × {quantity}
                      </dt>
                      <dd>{formatAmount(subtotal)}</dd>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold dark:border-white/10">
                      <dt>Total</dt>
                      <dd className="gradient-text">{formatAmount(subtotal)}</dd>
                    </div>
                  </dl>

                  <button
                    type="button"
                    onClick={book}
                    disabled={booking}
                    className="btn-primary w-full"
                  >
                    {booking ? (
                      <><Spinner size="sm" className="border-white" /> Starting…</>
                    ) : user ? (
                      'Book now'
                    ) : (
                      'Sign in to book'
                    )}
                  </button>

                  <ul className="mt-4 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {['Instant QR ticket by email', 'Secure payment via Stripe', 'Free cancellation up to 24h before'].map((t) => (
                      <li key={t} className="flex items-center gap-2">
                        <FiCheck className="size-3.5 shrink-0 text-success-500" aria-hidden="true" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <div className="mt-4 flex gap-2">
                <WishlistButton eventId={event._id} className="btn-ghost flex-1 justify-center" showLabel />
                <button type="button" onClick={share} className="btn-ghost flex-1 justify-center">
                  <FiShare2 className="size-4" aria-hidden="true" /> Share
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
