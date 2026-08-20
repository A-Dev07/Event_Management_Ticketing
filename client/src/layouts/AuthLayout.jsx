import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

/** Centered card shell shared by login, register and the password flows. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="relative flex min-h-[calc(100vh-57px)] items-center justify-center overflow-hidden px-4 py-12">

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-md"
      >
        <div className="mb-6 text-center">
          <Link to="/" className="text-2xl font-semibold gradient-text">EventHub</Link>
        </div>

        <div className="card">
          <div className="mb-6 text-center">
            <h1 className="text-2xl">{title}</h1>
            {subtitle && (
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
            )}
          </div>

          {children}
        </div>

        {footer && (
          <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">{footer}</p>
        )}
      </motion.div>
    </div>
  );
}
