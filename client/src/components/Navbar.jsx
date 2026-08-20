import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { FiMenu, FiX, FiSearch, FiChevronDown, FiLogOut, FiGrid, FiUser } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import ThemeToggle from '@/components/ThemeToggle';
import { useAuth } from '@/context/AuthContext';
import { initials } from '@/utils/format';

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/events', label: 'Events' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState('');

  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const menuRef = useRef(null);

  // Close both menus on navigation, or the mobile drawer stays open over
  // the page the user just moved to.
  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  // Dismiss the account dropdown on outside click and on Escape.
  useEffect(() => {
    if (!menuOpen) return;

    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);

    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  // Stop the page scrolling behind the open mobile drawer.
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  const submitSearch = (e) => {
    e.preventDefault();
    const q = search.trim();
    navigate(q ? `/events?search=${encodeURIComponent(q)}` : '/events');
    setSearch('');
  };

  // Organizers and admins land on their own dashboard, not the attendee one.
  const dashboardPath =
    user?.role === 'admin' ? '/admin' : user?.role === 'organizer' ? '/organizer' : '/dashboard';

  const linkClass = ({ isActive }) =>
    [
      'relative text-sm transition-colors',
      isActive
        ? 'font-medium text-brand-600 dark:text-brand-400'
        : 'text-slate-600 hover:text-brand-600 dark:text-slate-300 dark:hover:text-brand-400',
    ].join(' ');

  return (
    <header className="sticky top-0 z-40 glass border-b-2">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
        <Link to="/" className="shrink-0 text-xl font-semibold gradient-text">
          EventHub
        </Link>

        <nav className="hidden items-center gap-6 lg:flex" aria-label="Main">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <form onSubmit={submitSearch} className="ml-auto hidden max-w-xs flex-1 md:block" role="search">
          <div className="relative">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events…"
              aria-label="Search events"
              className="input py-2 pl-9 text-sm"
            />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <ThemeToggle />

          {user ? (
            <div className="relative hidden md:block" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="btn-ghost gap-2 px-2"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                {user.avatar ? (
                  <img src={user.avatar} alt="" className="size-7 rounded-full object-cover" />
                ) : (
                  <span className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-brand-600 to-accent-500 text-xs font-semibold text-white">
                    {initials(user.name)}
                  </span>
                )}
                <span className="max-w-24 truncate text-sm">{user.name}</span>
                <FiChevronDown className={`size-4 transition-transform ${menuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.15 }}
                    role="menu"
                    className="absolute right-0 mt-2 w-56 overflow-hidden border-2 border-ink bg-card shadow-[var(--shadow-glass)] dark:border-paper dark:bg-ink-900"
                  >
                    <div className="border-b border-slate-100 px-4 py-3 dark:border-white/10">
                      <p className="truncate text-sm font-medium">{user.name}</p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
                      <span className="mt-1.5 inline-block rounded-full bg-brand-500/15 px-2 py-0.5 text-xs capitalize text-brand-600 dark:text-brand-400">
                        {user.role}
                      </span>
                    </div>

                    <Link to={dashboardPath} role="menuitem" className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-50 dark:hover:bg-white/5">
                      <FiGrid className="size-4" aria-hidden="true" /> Dashboard
                    </Link>
                    <Link to="/dashboard/profile" role="menuitem" className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-50 dark:hover:bg-white/5">
                      <FiUser className="size-4" aria-hidden="true" /> Profile
                    </Link>
                    <button
                      type="button"
                      onClick={logout}
                      role="menuitem"
                      className="flex w-full items-center gap-3 border-t border-slate-100 px-4 py-2.5 text-sm text-danger-500 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5"
                    >
                      <FiLogOut className="size-4" aria-hidden="true" /> Log out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link to="/login" className="btn-ghost">Log in</Link>
              <Link to="/register" className="btn-primary">Sign up</Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="btn-ghost p-2 lg:hidden"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <FiX className="size-5" /> : <FiMenu className="size-5" />}
          </button>
        </div>
      </div>

      {/* ── Mobile drawer ── */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-slate-200 lg:hidden dark:border-white/10"
          >
            <div className="space-y-1 px-4 py-4">
              <form onSubmit={submitSearch} className="mb-3 md:hidden" role="search">
                <div className="relative">
                  <FiSearch className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search events…"
                    aria-label="Search events"
                    className="input py-2 pl-9 text-sm"
                  />
                </div>
              </form>

              {LINKS.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.end}
                  className={({ isActive }) =>
                    `block rounded-lg px-3 py-2.5 text-sm ${
                      isActive
                        ? 'bg-brand-500/10 font-medium text-brand-600 dark:text-brand-400'
                        : 'hover:bg-slate-100 dark:hover:bg-white/5'
                    }`
                  }
                >
                  {l.label}
                </NavLink>
              ))}

              <div className="mt-3 flex flex-col gap-2 border-t border-slate-200 pt-3 dark:border-white/10">
                {user ? (
                  <>
                    <Link to={dashboardPath} className="btn-outline w-full">Dashboard</Link>
                    <button type="button" onClick={logout} className="btn-ghost w-full text-danger-500">
                      Log out
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="btn-outline w-full">Log in</Link>
                    <Link to="/register" className="btn-primary w-full">Sign up</Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
