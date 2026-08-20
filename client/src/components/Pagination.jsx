import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

/**
 * Builds a compact page list with ellipses:
 *   1 … 4 [5] 6 … 20
 *
 * Rendering every page number breaks the layout once a list passes a few
 * dozen pages, so only a window around the current page is shown.
 */
function pageList(current, total, window = 1) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const pages = new Set([1, total, current]);
  for (let i = 1; i <= window; i++) {
    if (current - i > 1) pages.add(current - i);
    if (current + i < total) pages.add(current + i);
  }

  const sorted = [...pages].sort((a, b) => a - b);
  const out = [];

  sorted.forEach((p, i) => {
    // A gap of more than 1 becomes an ellipsis marker.
    if (i > 0 && p - sorted[i - 1] > 1) out.push(`gap-${p}`);
    out.push(p);
  });

  return out;
}

export default function Pagination({ page, totalPages, onChange, className = '' }) {
  if (!totalPages || totalPages <= 1) return null;

  const pages = pageList(page, totalPages);

  const btn = (active) =>
    [
      'grid size-9 place-items-center rounded-lg text-sm transition-colors',
      active
        ? 'bg-gradient-to-r from-brand-600 to-accent-500 font-medium text-white'
        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10',
    ].join(' ');

  return (
    <nav className={`flex items-center justify-center gap-1.5 ${className}`} aria-label="Pagination">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        className="grid size-9 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-white/10"
        aria-label="Previous page"
      >
        <FiChevronLeft className="size-4" aria-hidden="true" />
      </button>

      {pages.map((p) =>
        typeof p === 'string' ? (
          <span key={p} className="px-1 text-slate-400" aria-hidden="true">…</span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            className={btn(p === page)}
            aria-label={`Page ${p}`}
            aria-current={p === page ? 'page' : undefined}
          >
            {p}
          </button>
        ),
      )}

      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        className="grid size-9 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-white/10"
        aria-label="Next page"
      >
        <FiChevronRight className="size-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
