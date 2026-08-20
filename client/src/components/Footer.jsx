import { Link } from 'react-router-dom';
import { FiTwitter, FiInstagram, FiLinkedin, FiGithub, FiMail, FiMapPin } from 'react-icons/fi';

const COLUMNS = [
  {
    title: 'Explore',
    links: [
      { to: '/events', label: 'All Events' },
      { to: '/events?upcoming=true', label: 'Upcoming' },
      { to: '/events?isFree=true', label: 'Free Events' },
      { to: '/events?featured=true', label: 'Featured' },
    ],
  },
  {
    title: 'Categories',
    links: [
      { to: '/events?category=music', label: 'Music' },
      { to: '/events?category=technology', label: 'Technology' },
      { to: '/events?category=sports', label: 'Sports' },
      { to: '/events?category=comedy', label: 'Comedy' },
    ],
  },
  {
    title: 'Company',
    links: [
      { to: '/about', label: 'About Us' },
      { to: '/contact', label: 'Contact' },
      { to: '/register', label: 'Become an Organizer' },
    ],
  },
];

const SOCIALS = [
  { Icon: FiTwitter, label: 'Twitter', href: '#' },
  { Icon: FiInstagram, label: 'Instagram', href: '#' },
  { Icon: FiLinkedin, label: 'LinkedIn', href: '#' },
  { Icon: FiGithub, label: 'GitHub', href: '#' },
];

export default function Footer() {
  return (
    <footer className="glass border-t-4">
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Link to="/" className="text-2xl font-semibold gradient-text">EventHub</Link>

            <p className="mt-3 max-w-sm text-sm text-slate-500 dark:text-slate-400">
              Discover concerts, conferences, workshops and festivals near you — and book
              your seat in a couple of taps.
            </p>

            <div className="mt-5 space-y-2 text-sm text-slate-500 dark:text-slate-400">
              <p className="flex items-center gap-2">
                <FiMail className="size-4 shrink-0" aria-hidden="true" />
                <a href="mailto:hello@eventhub.test" className="hover:text-brand-600 dark:hover:text-brand-400">
                  hello@eventhub.test
                </a>
              </p>
              <p className="flex items-center gap-2">
                <FiMapPin className="size-4 shrink-0" aria-hidden="true" />
                Pune, Maharashtra, India
              </p>
            </div>

            <div className="mt-5 flex gap-2">
              {SOCIALS.map(({ Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  aria-label={label}
                  className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-brand-500 hover:text-brand-600 dark:border-white/10 dark:text-slate-400 dark:hover:text-brand-400"
                >
                  <Icon className="size-4" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h3 className="mb-3 text-sm font-semibold">{col.title}</h3>
              <ul className="space-y-2">
                {col.links.map((link) => (
                  <li key={link.to + link.label}>
                    <Link
                      to={link.to}
                      className="text-sm text-slate-500 transition-colors hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-400"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-6 text-sm text-slate-500 sm:flex-row dark:border-white/10 dark:text-slate-400">
          <p>© {new Date().getFullYear()} EventHub. All rights reserved.</p>
          <p>Built with the MERN stack.</p>
        </div>
      </div>
    </footer>
  );
}
