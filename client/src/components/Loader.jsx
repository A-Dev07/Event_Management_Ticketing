/**
 * Loading states.
 *
 * Lists use <SkeletonGrid> rather than a spinner: it reserves the final
 * layout, so content doesn't jump when it arrives.
 */

export function Spinner({ size = 'md', className = '' }) {
  const sizes = { sm: 'size-4 border-2', md: 'size-8 border-3', lg: 'size-12 border-4' };

  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block animate-spin rounded-full border-brand-500 border-t-transparent ${sizes[size]} ${className}`}
    />
  );
}

export function PageLoader({ label = 'Loading' }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
      <Spinner size="lg" />
      <p className="text-sm text-slate-500 dark:text-slate-400">{label}…</p>
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="card space-y-4" aria-hidden="true">
      <div className="skeleton h-44 w-full" />
      <div className="skeleton h-4 w-3/4" />
      <div className="skeleton h-3 w-1/2" />
      <div className="flex justify-between pt-2">
        <div className="skeleton h-6 w-20" />
        <div className="skeleton h-6 w-24" />
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 6 }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
      <span className="sr-only">Loading events</span>
    </div>
  );
}
