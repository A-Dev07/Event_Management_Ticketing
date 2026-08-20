import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FiSearch, FiSliders, FiX } from 'react-icons/fi';
import EventCard from '@/components/EventCard';
import FilterSidebar from '@/components/FilterSidebar';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { SkeletonGrid } from '@/components/Loader';
import { eventService } from '@/services/event.service';
import { useApi } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';

const SORTS = [
  { value: 'date', label: 'Date: soonest' },
  { value: '-date', label: 'Date: latest' },
  { value: 'price', label: 'Price: low to high' },
  { value: '-price', label: 'Price: high to low' },
  { value: '-popularity', label: 'Most booked' },
  { value: '-rating', label: 'Highest rated' },
  { value: '-createdAt', label: 'Recently added' },
];

/**
 * Filter keys mirrored into the query string. `page` is handled separately.
 *
 * Anything the API accepts must be listed here, or the parameter is silently
 * dropped: it won't reach the request, and the next filter change wipes it
 * from the URL. `isFree` is what the footer's "Free Events" link uses.
 */
const FILTER_KEYS = [
  'search', 'category', 'location', 'minPrice', 'maxPrice',
  'startDate', 'endDate', 'isFree', 'upcoming', 'featured', 'sort',
];

export default function Events() {
  /*
   * The URL is the single source of truth for filters.
   *
   * That makes a filtered view shareable, makes the browser's back button
   * step through filter changes, and means a reload doesn't silently reset
   * everything the user selected.
   */
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => {
    const f = {};
    FILTER_KEYS.forEach((k) => { f[k] = searchParams.get(k) ?? ''; });
    f.page = Number(searchParams.get('page')) || 1;
    return f;
  }, [searchParams]);

  // The text input is local so typing stays responsive; the URL updates only
  // once typing settles, otherwise every keystroke pushes a history entry.
  const [searchInput, setSearchInput] = useState(filters.search);
  const debouncedSearch = useDebounce(searchInput, 450);

  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => { document.title = 'Events — EventHub'; }, []);

  const applyFilters = useCallback(
    (next) => {
      const params = new URLSearchParams();
      FILTER_KEYS.forEach((k) => { if (next[k]) params.set(k, next[k]); });
      if (next.page && next.page > 1) params.set('page', String(next.page));
      // replace: filter tweaks shouldn't each become a separate back-button step.
      setSearchParams(params, { replace: true });
    },
    [setSearchParams],
  );

  // Push the settled search term into the URL.
  useEffect(() => {
    if (debouncedSearch === filters.search) return;
    applyFilters({ ...filters, search: debouncedSearch, page: 1 });
    // filters is derived from searchParams; including it would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // Keep the input in sync when the URL changes from elsewhere — a navbar
  // search, a footer link, or the back button.
  useEffect(() => { setSearchInput(filters.search); }, [filters.search]);

  const { data, loading, error } = useApi(
    () =>
      eventService.list({
        ...Object.fromEntries(FILTER_KEYS.map((k) => [k, filters[k]])),
        page: filters.page,
        limit: 12,
      }),
    [searchParams.toString()],
  );

  const events = data?.events ?? [];
  const meta = data?.meta;

  const activeCount = FILTER_KEYS.filter((k) => k !== 'sort' && k !== 'search' && filters[k]).length;

  const changePage = (page) => {
    applyFilters({ ...filters, page });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const reset = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <header className="mb-8">
        <h1 className="text-3xl sm:text-4xl">
          {filters.search ? (
            <>Results for “<span className="gradient-text">{filters.search}</span>”</>
          ) : filters.category ? (
            // Derived from the slug rather than fetching the category just for
            // its name — "All events" above a filtered list reads as a bug.
            <><span className="gradient-text capitalize">{filters.category.replace(/-/g, ' ')}</span> events</>
          ) : (
            'All events'
          )}
        </h1>
        <p className="mt-2 text-slate-500 dark:text-slate-400">
          {loading
            ? 'Searching…'
            : meta
              ? `${meta.total} event${meta.total === 1 ? '' : 's'} found`
              : ''}
        </p>
      </header>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1">
          <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search events by name or description…"
            // Distinct from the navbar's "Search events" — two controls on one
            // page must not share an accessible name, or a screen reader
            // announces them identically with no way to tell them apart.
            aria-label="Search events by name or description"
            className="input pl-10"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="Clear search"
            >
              <FiX className="size-4" />
            </button>
          )}
        </div>

        <label className="sr-only" htmlFor="sort-select">Sort by</label>
        <select
          id="sort-select"
          value={filters.sort || 'date'}
          onChange={(e) => applyFilters({ ...filters, sort: e.target.value, page: 1 })}
          className="input w-auto"
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="btn-outline lg:hidden"
          aria-label="Open filters"
        >
          <FiSliders className="size-4" aria-hidden="true" />
          Filters
          {activeCount > 0 && (
            <span className="rounded-full bg-brand-500 px-1.5 text-xs text-white">{activeCount}</span>
          )}
        </button>
      </div>

      <div className="flex gap-8">
        <div className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-20">
            <FilterSidebar
              filters={filters}
              onChange={applyFilters}
              onReset={reset}
              activeCount={activeCount}
            />
          </div>
        </div>

        <div className="min-w-0 flex-1">
          {loading && <SkeletonGrid count={6} />}

          {!loading && error && (
            <EmptyState icon="⚠️" title="Couldn’t load events" message={error} />
          )}

          {!loading && !error && events.length === 0 && (
            <EmptyState
              icon="🔍"
              title="No events match your filters"
              message="Try widening your search — clear a filter or two and see what else is on."
              actionLabel="Clear all filters"
              onAction={reset}
            />
          )}

          {!loading && !error && events.length > 0 && (
            <>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {events.map((event, i) => (
                  <EventCard key={event._id} event={event} index={i} />
                ))}
              </div>

              <Pagination
                page={meta.page}
                totalPages={meta.totalPages}
                onChange={changePage}
                className="mt-12"
              />
            </>
          )}
        </div>
      </div>

      {/* ── Mobile filter drawer ── */}
      {drawerOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="fixed inset-y-0 right-0 z-50 w-80 max-w-[85vw] overflow-y-auto bg-white p-5 shadow-xl lg:hidden dark:bg-ink-900">
            <FilterSidebar
              filters={filters}
              onChange={applyFilters}
              onReset={reset}
              onClose={() => setDrawerOpen(false)}
              activeCount={activeCount}
            />
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="btn-primary mt-6 w-full"
            >
              Show {meta?.total ?? 0} result{meta?.total === 1 ? '' : 's'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
