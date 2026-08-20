import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiSearch, FiMapPin, FiArrowRight } from 'react-icons/fi';

const STATS = [
  { value: '500+', label: 'Events hosted', tilt: '-rotate-2' },
  { value: '50k+', label: 'Tickets sold', tilt: 'rotate-1' },
  { value: '120+', label: 'Cities', tilt: '-rotate-1' },
  { value: '4.8★', label: 'Avg rating', tilt: 'rotate-2' },
];

const TAGS = ['Music', 'Technology', 'Comedy', 'Food'];

export default function Hero() {
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const navigate = useNavigate();

  const submit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('search', query.trim());
    if (city.trim()) params.set('location', city.trim());
    navigate(`/events?${params}`);
  };

  return (
    <section className="paper-grid border-b-4 border-ink dark:border-paper">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:py-24">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <span className="inline-block -rotate-2 border-2 border-ink bg-flame px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-[3px_3px_0_0_var(--hard)]">
            ✦ 500+ events on sale right now
          </span>

          {/* Poster headline: solid / outline / highlighted, stacked. */}
          <h1 className="mt-6 font-display uppercase leading-[0.92] tracking-tight text-[clamp(3rem,9vw,7.5rem)]">
            <span className="block">Find events</span>
            <span aria-hidden="true" className="text-outline block">
              that move
            </span>
            {/* Screen readers get the plain line; the stroked one above is decorative. */}
            <span className="sr-only">that move</span>
            <span className="mt-1 inline-block -rotate-1 border-2 border-ink bg-acid px-4 text-ink shadow-[6px_6px_0_0_var(--hard)] dark:border-ink">
              you.
            </span>
          </h1>

          <p className="mt-7 max-w-xl text-lg font-medium">
            Concerts, conferences, workshops and festivals — book in seconds,
            get a QR ticket by email, walk straight in.
          </p>

          {/* Search: one bordered slab, hard shadow, no rounded corners. */}
          <form
            onSubmit={submit}
            role="search"
            className="mt-8 flex max-w-2xl flex-col border-2 border-ink bg-card shadow-[var(--shadow-glow)] sm:flex-row dark:border-paper dark:bg-ink-900"
          >
            <div className="relative flex-1 border-b-2 border-ink sm:border-b-0 sm:border-r-2 dark:border-paper">
              <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 opacity-50" aria-hidden="true" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search events, artists, topics…"
                aria-label="Search events"
                className="w-full bg-transparent py-3.5 pl-10 pr-3 text-sm font-medium outline-none placeholder:opacity-50"
              />
            </div>

            <div className="relative border-b-2 border-ink sm:w-44 sm:border-b-0 sm:border-r-2 dark:border-paper">
              <FiMapPin className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 opacity-50" aria-hidden="true" />
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                aria-label="Filter by city"
                className="w-full bg-transparent py-3.5 pl-10 pr-3 text-sm font-medium outline-none placeholder:opacity-50"
              />
            </div>

            <button
              type="submit"
              className="bg-acid px-8 py-3.5 text-sm font-bold uppercase tracking-wide text-ink transition-colors hover:bg-flame hover:text-white"
            >
              Search
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
            <span className="font-bold uppercase text-xs tracking-wider opacity-60">Popular:</span>
            {TAGS.map((tag, i) => (
              <Link
                key={tag}
                to={`/events?category=${tag.toLowerCase()}`}
                className={`border-2 border-ink bg-card px-3 py-1 text-xs font-bold uppercase transition-colors hover:bg-acid dark:border-paper dark:bg-ink-900 dark:hover:bg-acid dark:hover:text-ink ${
                  i % 2 ? 'rotate-1' : '-rotate-1'
                }`}
              >
                {tag}
              </Link>
            ))}

            <Link
              to="/events"
              className="group ml-auto inline-flex items-center gap-2 font-bold uppercase text-xs tracking-wider underline decoration-2 underline-offset-4"
            >
              Browse all events
              <FiArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          </div>
        </motion.div>

        {/* Stat stickers, slapped on at slightly wrong angles — on purpose. */}
        <motion.dl
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15 }}
          className="mt-14 grid max-w-3xl grid-cols-2 gap-5 sm:grid-cols-4"
        >
          {STATS.map((s) => (
            <div
              key={s.label}
              className={`border-2 border-ink bg-card p-4 text-center shadow-[4px_4px_0_0_var(--hard)] dark:border-paper dark:bg-ink-900 ${s.tilt}`}
            >
              <dt className="sr-only">{s.label}</dt>
              <dd>
                <span className="block font-display text-3xl">{s.value}</span>
                <span className="mt-1 block text-xs font-bold uppercase tracking-wider opacity-60">
                  {s.label}
                </span>
              </dd>
            </div>
          ))}
        </motion.dl>
      </div>
    </section>
  );
}
