import { Link } from 'react-router-dom';

/**
 * Stand-in for a page that hasn't been built yet.
 *
 * Every route in App.jsx resolves to a real component from day one, so the
 * nav can be clicked end-to-end immediately and nobody has to edit the route
 * table when their page lands — they just swap the import.
 *
 * Delete a usage by replacing it with the real page component.
 */
export default function Placeholder({ title, owner, module, description }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <div className="card w-full">
        <p className="mb-2 text-xs font-medium uppercase tracking-widest text-brand-500">
          Coming in {module}
        </p>

        <h1 className="mb-3 text-3xl gradient-text">{title}</h1>

        {description && (
          <p className="mx-auto mb-6 max-w-md text-sm text-slate-600 dark:text-slate-400">
            {description}
          </p>
        )}

        <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-slate-100 px-4 py-1.5 text-xs text-slate-600 dark:bg-white/10 dark:text-slate-300">
          <span className="size-2 animate-pulse rounded-full bg-warning-500" />
          Owned by {owner}
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn-primary">Back to home</Link>
          <Link to="/events" className="btn-outline">Browse events</Link>
        </div>
      </div>
    </div>
  );
}
