import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiHome, FiArrowLeft, FiSearch } from 'react-icons/fi';

export default function NotFound() {
  const navigate = useNavigate();

  useEffect(() => { document.title = 'Page not found — EventHub'; }, []);

  return (
    <div className="relative flex min-h-[70vh] items-center justify-center overflow-hidden px-4 py-16">

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="max-w-md text-center"
      >
        <p className="text-7xl font-bold gradient-text sm:text-8xl">404</p>

        <h1 className="mt-4 text-2xl">This page doesn’t exist</h1>

        <p className="mt-3 text-slate-500 dark:text-slate-400">
          The link may be broken, or the event you’re looking for has been removed.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn-primary">
            <FiHome className="size-4" aria-hidden="true" /> Go home
          </Link>
          <Link to="/events" className="btn-outline">
            <FiSearch className="size-4" aria-hidden="true" /> Browse events
          </Link>
          <button type="button" onClick={() => navigate(-1)} className="btn-ghost">
            <FiArrowLeft className="size-4" aria-hidden="true" /> Go back
          </button>
        </div>
      </motion.div>
    </div>
  );
}
