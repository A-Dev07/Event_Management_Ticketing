import { motion } from 'framer-motion';
import { FiStar } from 'react-icons/fi';
import { initials } from '@/utils/format';

/*
 * Placeholder copy for the demo build. These are illustrative, not real
 * customer quotes — swap them for genuine ones before going live, and don't
 * attach real names or photos to invented testimonials.
 */
const TESTIMONIALS = [
  {
    name: 'Priya Menon',
    role: 'Regular attendee',
    rating: 5,
    quote: 'Booked a concert during my commute and the ticket was in my inbox before I got off the train. The QR scanned first time at the gate.',
  },
  {
    name: 'Rahul Verma',
    role: 'Event organizer',
    rating: 5,
    quote: 'Setting up an event takes minutes and the dashboard shows exactly how sales are tracking. Check-in scanning has been flawless across three events.',
  },
  {
    name: 'Sneha Kulkarni',
    role: 'Workshop host',
    rating: 4,
    quote: 'The seat management is what sold me — no more double bookings from a spreadsheet, and refunds are handled without me chasing anyone.',
  },
];

export default function Testimonials() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16">
      <div className="mb-12 text-center">
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-500">
          Testimonials
        </p>
        <h2 className="text-3xl sm:text-4xl">Loved by attendees and organizers</h2>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {TESTIMONIALS.map((t, i) => (
          <motion.figure
            key={t.name}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.35, delay: i * 0.1 }}
            className="card flex h-full flex-col"
          >
            <div className="mb-3 flex gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
              {Array.from({ length: 5 }, (_, s) => (
                <FiStar
                  key={s}
                  aria-hidden="true"
                  className={`size-4 ${s < t.rating ? 'fill-warning-500 text-warning-500' : 'text-slate-300 dark:text-white/20'}`}
                />
              ))}
            </div>

            <blockquote className="flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              “{t.quote}”
            </blockquote>

            <figcaption className="mt-5 flex items-center gap-3 border-t border-slate-200 pt-4 dark:border-white/10">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-600 to-accent-500 text-sm font-semibold text-white">
                {initials(t.name)}
              </span>
              <span>
                <span className="block text-sm font-medium">{t.name}</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{t.role}</span>
              </span>
            </figcaption>
          </motion.figure>
        ))}
      </div>
    </section>
  );
}
