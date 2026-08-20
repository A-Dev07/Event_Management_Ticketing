import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiTarget, FiUsers, FiTrendingUp, FiArrowRight } from 'react-icons/fi';

const VALUES = [
  { Icon: FiTarget, title: 'Simple by default', body: 'Finding and booking an event should take under a minute. Every feature earns its place or it does not ship.' },
  { Icon: FiUsers, title: 'Built for both sides', body: 'Attendees want a ticket that works. Organizers want to know what is selling. We take both seriously.' },
  { Icon: FiTrendingUp, title: 'Honest by design', body: 'The price shown is the price paid, seat counts are real, and a ticket that says valid is valid.' },
];

const STEPS = [
  { n: '01', title: 'Discover', body: 'Search by name, category, city, date or price — or just browse what is on near you.' },
  { n: '02', title: 'Book', body: 'Pick your tickets and pay securely through Stripe. Seats are reserved the moment you start.' },
  { n: '03', title: 'Attend', body: 'Your QR ticket arrives by email instantly. Show it at the door and walk straight in.' },
];

export default function About() {
  useEffect(() => { document.title = 'About — EventHub'; }, []);

  return (
    <>
      <section className="relative overflow-hidden px-4 py-20">

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="mx-auto max-w-3xl text-center"
        >
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-brand-500">About us</p>
          <h1 className="text-4xl sm:text-5xl">
            Making live events <span className="gradient-text">easy to find</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-slate-600 dark:text-slate-400">
            EventHub connects people to the concerts, conferences and workshops happening
            around them — and gives organizers the tools to run them properly.
          </p>
        </motion.div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12">
        <div className="grid gap-6 md:grid-cols-3">
          {VALUES.map(({ Icon, title, body }, i) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: i * 0.1 }}
              className="card"
            >
              <span className="mb-4 grid size-11 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-accent-500 text-white">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h2 className="mb-2 text-lg">{title}</h2>
              <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">{body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white/50 py-16 dark:border-white/10 dark:bg-white/[0.02]">
        <div className="mx-auto max-w-7xl px-4">
          <div className="mb-12 text-center">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-500">How it works</p>
            <h2 className="text-3xl sm:text-4xl">Three steps, start to finish</h2>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <motion.div
                key={s.n}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: i * 0.12 }}
                className="relative text-center"
              >
                <span className="mb-4 inline-grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 to-accent-500 text-lg font-semibold text-white">
                  {s.n}
                </span>
                <h3 className="mb-2 text-lg">{s.title}</h3>
                <p className="mx-auto max-w-xs text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  {s.body}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h2 className="text-3xl">Ready to find your next event?</h2>
        <p className="mx-auto mt-3 max-w-md text-slate-500 dark:text-slate-400">
          Browse what's on now, or create an organizer account and start selling tickets today.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link to="/events" className="btn-primary">
            Browse events <FiArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link to="/register" className="btn-outline">Become an organizer</Link>
        </div>
      </section>
    </>
  );
}
