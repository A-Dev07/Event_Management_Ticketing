import { useState } from 'react';
import { toast } from 'react-toastify';
import { FiMail, FiCheck } from 'react-icons/fi';

export default function Newsletter() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);

  const submit = (e) => {
    e.preventDefault();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Please enter a valid email address');
      return;
    }

    /*
     * Front-end only for now. There is no /newsletter endpoint yet, so this
     * deliberately does not pretend to have stored anything — it just
     * acknowledges the input. Wire it to a real endpoint before launch.
     */
    setDone(true);
    toast.success('Thanks! We’ll be in touch when the newsletter launches.');
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-16">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-accent-600 px-6 py-14 text-center sm:px-12">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -left-10 -top-10 size-48 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-12 -right-6 size-56 rounded-full bg-white/10 blur-2xl" />
        </div>

        <div className="relative mx-auto max-w-xl">
          <span className="mb-5 inline-grid size-12 place-items-center rounded-2xl bg-white/15 text-white backdrop-blur">
            <FiMail className="size-5" aria-hidden="true" />
          </span>

          <h2 className="text-3xl text-white sm:text-4xl">Never miss an event</h2>

          <p className="mx-auto mt-3 max-w-md text-white/80">
            Get a short weekly email with the best events near you. No spam, and
            you can unsubscribe in one click.
          </p>

          {done ? (
            <p className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white/15 px-5 py-3 text-white backdrop-blur">
              <FiCheck className="size-5" aria-hidden="true" />
              You’re on the list
            </p>
          ) : (
            <form onSubmit={submit} className="mx-auto mt-8 flex max-w-md flex-col gap-3 sm:flex-row">
              <label htmlFor="newsletter-email" className="sr-only">Email address</label>
              <input
                id="newsletter-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="flex-1 rounded-xl border border-white/25 bg-white/15 px-4 py-3 text-sm text-white outline-none backdrop-blur placeholder:text-white/60 focus:border-white/50"
              />
              <button
                type="submit"
                className="btn shrink-0 bg-white font-medium text-brand-700 hover:bg-white/90 active:scale-[0.98]"
              >
                Subscribe
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
