import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { FiMail, FiMapPin, FiPhone, FiClock, FiUser, FiSend } from 'react-icons/fi';
import FormField from '@/components/FormField';
import { Spinner } from '@/components/Loader';

const DETAILS = [
  { Icon: FiMail, label: 'Email', value: 'hello@eventhub.test', href: 'mailto:hello@eventhub.test' },
  { Icon: FiPhone, label: 'Phone', value: '+91 20 1234 5678', href: 'tel:+912012345678' },
  { Icon: FiMapPin, label: 'Office', value: 'Koregaon Park, Pune, Maharashtra 411001' },
  { Icon: FiClock, label: 'Hours', value: 'Mon–Fri, 9:00 AM – 6:00 PM IST' },
];

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { document.title = 'Contact — EventHub'; }, []);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((err) => ({ ...err, [name]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();

    const next = {};
    if (form.name.trim().length < 2) next.name = 'Please enter your name';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Please enter a valid email';
    if (form.message.trim().length < 10) next.message = 'Please tell us a bit more (10+ characters)';

    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }

    setSubmitting(true);

    /*
     * There is no /contact endpoint yet, so this does not pretend the message
     * was delivered — it acknowledges the input and points at a real mailto
     * fallback. Wire it to a backend route before launch.
     */
    await new Promise((r) => setTimeout(r, 600));
    setSubmitting(false);
    setForm({ name: '', email: '', subject: '', message: '' });
    toast.info('Message form isn’t connected yet — please email hello@eventhub.test for now.');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-16">
      <div className="mb-12 text-center">
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-500">Contact</p>
        <h1 className="text-4xl">Get in touch</h1>
        <p className="mx-auto mt-3 max-w-md text-slate-500 dark:text-slate-400">
          Questions about a booking, or interested in hosting? We usually reply within one working day.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-4">
          {DETAILS.map(({ Icon, label, value, href }) => (
            <div key={label} className="card flex items-start gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-accent-500 text-white">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium">{label}</p>
                {href ? (
                  <a href={href} className="break-words text-sm text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-400">
                    {value}
                  </a>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">{value}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="card lg:col-span-2">
          <form onSubmit={submit} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Your name" name="name" value={form.name} onChange={change}
                error={errors.name} icon={FiUser} placeholder="Asha Rao" required
              />
              <FormField
                label="Email" name="email" type="email" value={form.email} onChange={change}
                error={errors.email} icon={FiMail} placeholder="you@example.com" required
              />
            </div>

            <FormField
              label="Subject" name="subject" value={form.subject} onChange={change}
              placeholder="What's this about?"
            />

            <div>
              <label htmlFor="contact-message" className="label">
                Message<span className="ml-0.5 text-danger-500" aria-hidden="true">*</span>
              </label>
              <textarea
                id="contact-message"
                name="message"
                value={form.message}
                onChange={change}
                rows={6}
                required
                aria-invalid={Boolean(errors.message)}
                className={`input resize-y ${errors.message ? 'border-danger-500' : ''}`}
                placeholder="Tell us how we can help…"
              />
              {errors.message && (
                <p role="alert" className="mt-1.5 text-xs text-danger-500">{errors.message}</p>
              )}
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full sm:w-auto">
              {submitting ? (
                <><Spinner size="sm" className="border-white" /> Sending…</>
              ) : (
                <><FiSend className="size-4" aria-hidden="true" /> Send message</>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
