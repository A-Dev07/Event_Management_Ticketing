import { Link } from 'react-router-dom';

/**
 * Shown when a list has no results.
 *
 * Always offers a way forward — an empty grid with no explanation reads as a
 * broken page rather than "no matches".
 */
export default function EmptyState({
  icon = '🔍',
  title = 'Nothing here yet',
  message,
  actionLabel,
  actionTo,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
      <div className="mb-4 text-5xl" aria-hidden="true">{icon}</div>

      <h3 className="mb-2 text-xl font-semibold">{title}</h3>

      {message && (
        <p className="mb-6 max-w-sm text-sm text-slate-500 dark:text-slate-400">{message}</p>
      )}

      {actionTo && <Link to={actionTo} className="btn-primary">{actionLabel}</Link>}
      {onAction && (
        <button type="button" onClick={onAction} className="btn-primary">{actionLabel}</button>
      )}
    </div>
  );
}
