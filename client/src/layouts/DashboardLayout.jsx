import { useState } from 'react';
import { Outlet, Link } from 'react-router-dom';
import { FiMenu, FiX } from 'react-icons/fi';
import DashboardSidebar from '@/components/dashboard/DashboardSidebar';
import ThemeToggle from '@/components/ThemeToggle';
import { useAuth } from '@/context/AuthContext';

/**
 * Chrome for every signed-in area — user, organizer and admin all share it.
 * The sidebar decides which sections to show based on role.
 */
export default function DashboardLayout() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 glass border-b-2">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="btn-ghost p-2 lg:hidden"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
            >
              {open ? <FiX className="size-5" /> : <FiMenu className="size-5" />}
            </button>
            <Link to="/" className="text-lg font-semibold gradient-text">EventHub</Link>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <span className="hidden text-sm text-slate-600 dark:text-slate-300 sm:inline">
              {user?.name}
              <span className="ml-2 rounded-full bg-brand-500/15 px-2 py-0.5 text-xs capitalize text-brand-600 dark:text-brand-400">
                {user?.role}
              </span>
            </span>
            <button type="button" onClick={logout} className="btn-outline">Log out</button>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop sidebar */}
        <aside className="hidden w-64 shrink-0 border-r-2 border-ink lg:block dark:border-paper">
          <div className="sticky top-[57px]">
            <DashboardSidebar />
          </div>
        </aside>

        {/* Mobile drawer */}
        {open && (
          <>
            <div
              className="fixed inset-0 z-40 bg-black/50 lg:hidden"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <aside className="fixed inset-y-0 left-0 z-50 w-64 overflow-y-auto border-r-2 border-ink bg-card lg:hidden dark:border-paper dark:bg-ink-900">
              <DashboardSidebar onNavigate={() => setOpen(false)} />
            </aside>
          </>
        )}

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
