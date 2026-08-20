import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiArrowRight } from 'react-icons/fi';

/** Shared heading for home-page sections. */
export default function SectionHeading({ eyebrow, title, subtitle, linkTo, linkLabel = 'View all' }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4 }}
      >
        {eyebrow && (
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-500">
            {eyebrow}
          </p>
        )}

        <h2 className="text-3xl sm:text-4xl">{title}</h2>

        {subtitle && (
          <p className="mt-2 max-w-xl text-slate-500 dark:text-slate-400">{subtitle}</p>
        )}
      </motion.div>

      {linkTo && (
        <Link
          to={linkTo}
          className="group inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:gap-2.5 dark:text-brand-400"
        >
          {linkLabel}
          <FiArrowRight className="size-4 transition-transform" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
