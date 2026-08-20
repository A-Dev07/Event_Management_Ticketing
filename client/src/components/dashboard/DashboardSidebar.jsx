/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║  SHARED FILE — see docs/TEAM.md                                  ║
 * ║  Nav items for all three roles are declared below. Adding a page  ║
 * ║  means adding one line to the matching array.                     ║
 * ║  Commit changes here alone, and push immediately.                 ║
 * ╚══════════════════════════════════════════════════════════════════╝
 */
import { NavLink } from 'react-router-dom';
import {
  FiGrid, FiUser, FiCreditCard, FiHeart, FiCalendar, FiPlusCircle,
  FiBarChart2, FiDollarSign, FiUsers, FiSettings, FiFileText,
  FiCheckSquare, FiTag,
} from 'react-icons/fi';
import { useAuth } from '@/context/AuthContext';

const NAV = {
  user: [
    { to: '/dashboard', label: 'Overview', icon: FiGrid, end: true },
    { to: '/dashboard/tickets', label: 'My Tickets', icon: FiTag },
    { to: '/dashboard/bookings', label: 'Booking History', icon: FiCalendar },
    { to: '/dashboard/payments', label: 'Payments', icon: FiCreditCard },
    { to: '/dashboard/wishlist', label: 'Wishlist', icon: FiHeart },
    { to: '/dashboard/profile', label: 'Profile', icon: FiUser },
  ],
  organizer: [
    { to: '/organizer', label: 'Overview', icon: FiGrid, end: true },
    { to: '/organizer/events', label: 'My Events', icon: FiCalendar },
    { to: '/organizer/events/create', label: 'Create Event', icon: FiPlusCircle },
    { to: '/organizer/scan', label: 'Scan Tickets', icon: FiCheckSquare },
    { to: '/organizer/analytics', label: 'Analytics', icon: FiBarChart2 },
    { to: '/organizer/revenue', label: 'Revenue', icon: FiDollarSign },
  ],
  admin: [
    { to: '/admin', label: 'Overview', icon: FiGrid, end: true },
    { to: '/admin/users', label: 'Users', icon: FiUsers },
    { to: '/admin/organizers', label: 'Organizers', icon: FiUser },
    { to: '/admin/events', label: 'Events', icon: FiCalendar },
    { to: '/admin/payments', label: 'Payments', icon: FiCreditCard },
    { to: '/admin/reports', label: 'Reports', icon: FiFileText },
    { to: '/admin/settings', label: 'Settings', icon: FiSettings },
  ],
};

export default function DashboardSidebar({ onNavigate }) {
  const { user } = useAuth();
  if (!user) return null;

  /*
   * Higher roles keep access to the sections below them: an organizer still
   * books tickets as a user, and an admin needs the organizer tools to
   * troubleshoot. So sections accumulate rather than replace.
   */
  const sections = [
    { key: 'user', title: 'My Account', items: NAV.user },
    ...(user.role === 'organizer' || user.role === 'admin'
      ? [{ key: 'organizer', title: 'Organizer', items: NAV.organizer }]
      : []),
    ...(user.role === 'admin'
      ? [{ key: 'admin', title: 'Administration', items: NAV.admin }]
      : []),
  ];

  return (
    <nav className="flex h-full flex-col gap-6 p-4" aria-label="Dashboard">
      {sections.map((section) => (
        <div key={section.key}>
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            {section.title}
          </p>
          <ul className="space-y-1">
            {section.items.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    [
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
                      isActive
                        ? 'bg-gradient-to-r from-brand-600 to-accent-500 font-medium text-white'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10',
                    ].join(' ')
                  }
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
