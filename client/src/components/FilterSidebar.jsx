import { FiX, FiRotateCcw } from 'react-icons/fi';
import { categoryService } from '@/services/event.service';
import { useApi } from '@/hooks/useApi';

const PRICE_BANDS = [
  { label: 'Any price', min: '', max: '' },
  { label: 'Free', min: '0', max: '0' },
  { label: 'Under ₹500', min: '', max: '500' },
  { label: '₹500 – ₹1,500', min: '500', max: '1500' },
  { label: '₹1,500 – ₹3,000', min: '1500', max: '3000' },
  { label: 'Over ₹3,000', min: '3000', max: '' },
];

/**
 * Filter panel for the events listing.
 *
 * Fully controlled — the parent owns filter state (which it mirrors into the
 * URL), so this component holds none of its own and stays in sync with the
 * browser's back button.
 */
export default function FilterSidebar({ filters, onChange, onReset, onClose, activeCount }) {
  const { data: categories } = useApi(() => categoryService.list(), []);

  const set = (patch) => onChange({ ...filters, ...patch, page: 1 });

  const activeBand = PRICE_BANDS.find(
    (b) => b.min === (filters.minPrice ?? '') && b.max === (filters.maxPrice ?? ''),
  );

  return (
    <aside className="space-y-6" aria-label="Filters">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          Filters
          {activeCount > 0 && (
            <span className="ml-2 rounded-full bg-brand-500/15 px-2 py-0.5 text-xs text-brand-600 dark:text-brand-400">
              {activeCount}
            </span>
          )}
        </h2>

        <div className="flex items-center gap-1">
          {activeCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-brand-600 dark:text-slate-400 dark:hover:bg-white/10"
            >
              <FiRotateCcw className="size-3" aria-hidden="true" /> Reset
            </button>
          )}

          {/* Only rendered inside the mobile drawer. */}
          {onClose && (
            <button type="button" onClick={onClose} className="btn-ghost p-1.5 lg:hidden" aria-label="Close filters">
              <FiX className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* ── Category ── */}
      <fieldset>
        <legend className="label">Category</legend>
        <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-white/5">
            <input
              type="radio"
              name="category"
              checked={!filters.category}
              onChange={() => set({ category: '' })}
              className="accent-brand-600"
            />
            All categories
          </label>

          {categories?.map((c) => (
            <label
              key={c._id}
              className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-white/5"
            >
              <input
                type="radio"
                name="category"
                checked={filters.category === c.slug}
                onChange={() => set({ category: c.slug })}
                className="accent-brand-600"
              />
              {c.name}
            </label>
          ))}
        </div>
      </fieldset>

      {/* ── Price ── */}
      <fieldset>
        <legend className="label">Price</legend>
        <div className="space-y-1">
          {PRICE_BANDS.map((band) => (
            <label
              key={band.label}
              className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-white/5"
            >
              <input
                type="radio"
                name="price"
                checked={activeBand?.label === band.label}
                onChange={() => set({ minPrice: band.min, maxPrice: band.max })}
                className="accent-brand-600"
              />
              {band.label}
            </label>
          ))}
        </div>
      </fieldset>

      {/* ── Location ── */}
      <div>
        <label htmlFor="filter-location" className="label">City</label>
        <input
          id="filter-location"
          value={filters.location ?? ''}
          onChange={(e) => set({ location: e.target.value })}
          placeholder="e.g. Pune"
          className="input"
        />
      </div>

      {/* ── Dates ── */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="filter-from" className="label">From</label>
          <input
            id="filter-from"
            type="date"
            value={filters.startDate ?? ''}
            onChange={(e) => set({ startDate: e.target.value })}
            className="input"
          />
        </div>
        <div>
          <label htmlFor="filter-to" className="label">To</label>
          <input
            id="filter-to"
            type="date"
            value={filters.endDate ?? ''}
            onChange={(e) => set({ endDate: e.target.value })}
            className="input"
          />
        </div>
      </div>

      {/* ── Toggles ── */}
      <fieldset className="space-y-1">
        <legend className="label">Show only</legend>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-white/5">
          <input
            type="checkbox"
            checked={filters.upcoming === 'true'}
            onChange={(e) => set({ upcoming: e.target.checked ? 'true' : '' })}
            className="accent-brand-600"
          />
          Upcoming events
        </label>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-white/5">
          <input
            type="checkbox"
            checked={filters.featured === 'true'}
            onChange={(e) => set({ featured: e.target.checked ? 'true' : '' })}
            className="accent-brand-600"
          />
          Featured only
        </label>
      </fieldset>
    </aside>
  );
}
