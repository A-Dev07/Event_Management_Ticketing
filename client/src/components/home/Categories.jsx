import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import * as Fi from 'react-icons/fi';
import SectionHeading from '@/components/SectionHeading';
import { categoryService } from '@/services/event.service';
import { useApi } from '@/hooks/useApi';

/**
 * Category names come from the database, and each row stores a react-icons
 * name like "FiMusic". Resolving it from the namespace keeps the icon
 * editable by an admin without a redeploy; FiTag covers a bad or missing name.
 */
const iconFor = (name) => Fi[name] || Fi.FiTag;

/*
 * The DB stores gradient classes from the old design; the poster look wants
 * flat ink-bordered chips, so the stored color is ignored and a rotating
 * palette applied by position instead.
 */
const CHIP = [
  'bg-acid text-ink',
  'bg-flame text-white',
  'bg-info-500 text-white',
  'bg-success-500 text-white',
];

export default function Categories() {
  const { data: categories, loading } = useApi(
    () => categoryService.list({ withCounts: true }),
    [],
  );

  return (
    <section className="mx-auto max-w-7xl px-4 py-16">
      <SectionHeading
        eyebrow="Browse by interest"
        title="Popular categories"
        subtitle="Jump straight to the kind of event you're after."
        linkTo="/events"
        linkLabel="All events"
      />

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-7">
          {Array.from({ length: 14 }, (_, i) => (
            <div key={i} className="skeleton h-28" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-7">
          {categories?.map((cat, i) => {
            const Icon = iconFor(cat.icon);

            return (
              <motion.div
                key={cat._id}
                initial={{ opacity: 0, scale: 0.94 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: Math.min(i * 0.03, 0.3) }}
              >
                <Link
                  to={`/events?category=${cat.slug}`}
                  className="group flex h-full flex-col items-center gap-2 border-2 border-ink bg-card p-4 text-center transition-all hover:-translate-y-1 hover:shadow-[var(--shadow-glass)] dark:border-paper dark:bg-ink-900"
                >
                  <span className={`grid size-11 place-items-center border-2 border-ink ${CHIP[i % CHIP.length]} ${i % 2 ? "rotate-2" : "-rotate-2"}`}>
                    <Icon className="size-5" aria-hidden="true" />
                  </span>

                  <span className="text-sm font-medium">{cat.name}</span>

                  <span className="text-xs text-slate-400">
                    {cat.eventCount} {cat.eventCount === 1 ? 'event' : 'events'}
                  </span>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </section>
  );
}
