import { motion } from 'framer-motion';
import { FiShield, FiZap, FiSmartphone, FiRefreshCw, FiTag, FiHeadphones } from 'react-icons/fi';

const FEATURES = [
  {
    Icon: FiShield,
    title: 'Secure payments',
    body: 'Card details go straight to Stripe and never touch our servers. Every ticket is cryptographically signed.',
  },
  {
    Icon: FiZap,
    title: 'Instant tickets',
    body: 'Your QR ticket and PDF arrive by email the moment payment clears — no waiting, no queues.',
  },
  {
    Icon: FiSmartphone,
    title: 'Works everywhere',
    body: 'Book on your phone on the way to work and scan straight from your screen at the door.',
  },
  {
    Icon: FiRefreshCw,
    title: 'Easy cancellation',
    body: 'Plans changed? Cancel eligible bookings yourself and the seats go straight back on sale.',
  },
  {
    Icon: FiTag,
    title: 'Honest pricing',
    body: 'The price you see is the price you pay. No surprise fees at the last step of checkout.',
  },
  {
    Icon: FiHeadphones,
    title: 'Real support',
    body: 'Questions about a booking go to a person who can actually look it up and fix it.',
  },
];

export default function WhyChooseUs() {
  return (
    <section className="border-y border-slate-200 bg-white/50 py-16 dark:border-white/10 dark:bg-white/[0.02]">
      <div className="mx-auto max-w-7xl px-4">
        <div className="mb-12 text-center">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-500">
            Why EventHub
          </p>
          <h2 className="text-3xl sm:text-4xl">Everything you need, nothing you don't</h2>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ Icon, title, body }, i) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: Math.min(i * 0.06, 0.3) }}
              className="card"
            >
              <span className="mb-4 grid size-11 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-accent-500 text-white">
                <Icon className="size-5" aria-hidden="true" />
              </span>

              <h3 className="mb-2 text-lg">{title}</h3>
              <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">{body}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
