import { motion } from 'framer-motion';

const TONES = {
  brand: 'bg-acid text-ink',
  success: 'bg-success-500 text-white',
  warning: 'bg-flame text-white',
  info: 'bg-info-500 text-white',
  danger: 'bg-danger-500 text-white',
};

/** Headline metric tile used across all three dashboards. */
export default function StatCard({ icon: Icon, label, value, sub, tone = 'brand', index = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.06 }}
      className="card flex items-start gap-4"
    >
      {Icon && (
        <span className={`grid size-11 shrink-0 place-items-center border-2 border-ink ${TONES[tone]}`}>
          <Icon className="size-5" aria-hidden="true" />
        </span>
      )}

      <div className="min-w-0">
        <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
        <p className="truncate text-2xl font-semibold">{value}</p>
        {sub && <p className="mt-0.5 truncate text-xs text-slate-400">{sub}</p>}
      </div>
    </motion.div>
  );
}
