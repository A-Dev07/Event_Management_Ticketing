import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiChevronDown } from 'react-icons/fi';

const FAQS = [
  {
    q: 'How do I get my ticket after booking?',
    a: 'As soon as your payment clears, we email a PDF ticket with a unique QR code. It also appears under My Tickets in your dashboard, where you can download it again any time.',
  },
  {
    q: 'What happens if I close the browser during payment?',
    a: 'Nothing is lost. Payment confirmation is handled server-side by Stripe, so your booking completes and your ticket is emailed even if you never see the confirmation screen.',
  },
  {
    q: 'Can I cancel a booking?',
    a: 'Yes, if the organizer allows it and the event is more than 24 hours away. Cancel from your booking history and the seats immediately return to sale.',
  },
  {
    q: 'Is my card information safe?',
    a: 'Card details are entered directly into Stripe’s secure fields and never reach our servers. We only ever store a payment reference.',
  },
  {
    q: 'How do I become an organizer?',
    a: 'Choose “Organizer” when you register, or contact us to upgrade an existing account. You can then create events, which go live once an admin approves them.',
  },
  {
    q: 'Can I use one ticket for several people?',
    a: 'No. Each ticket carries a signed, single-use QR code that stops working after its first scan, so one ticket admits one entry.',
  },
];

export default function FAQ() {
  // Single-open accordion: keeps the section short and the answer in view.
  const [open, setOpen] = useState(0);

  return (
    <section className="border-y border-slate-200 bg-white/50 py-16 dark:border-white/10 dark:bg-white/[0.02]">
      <div className="mx-auto max-w-3xl px-4">
        <div className="mb-10 text-center">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-500">FAQ</p>
          <h2 className="text-3xl sm:text-4xl">Questions, answered</h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((item, i) => {
            const isOpen = open === i;

            return (
              <div key={item.q} className="overflow-hidden rounded-xl border border-slate-200 dark:border-white/10">
                <h3>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? -1 : i)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${i}`}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium transition-colors hover:bg-slate-50 dark:hover:bg-white/5"
                  >
                    {item.q}
                    <FiChevronDown
                      aria-hidden="true"
                      className={`size-4 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                </h3>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`faq-panel-${i}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <p className="px-5 pb-4 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
