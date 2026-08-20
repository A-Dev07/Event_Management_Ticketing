import { useState, useEffect } from 'react';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiUser, FiMail, FiLock, FiPhone, FiCheck } from 'react-icons/fi';
import AuthLayout from '@/layouts/AuthLayout';
import FormField from '@/components/FormField';
import { Spinner } from '@/components/Loader';
import { useAuth } from '@/context/AuthContext';

const HOME_FOR = { admin: '/admin', organizer: '/organizer', user: '/dashboard' };

/** Mirrors the server's policy in validators/auth.validator.js. */
const RULES = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'Contains a letter', test: (p) => /[A-Za-z]/.test(p) },
  { label: 'Contains a number', test: (p) => /[0-9]/.test(p) },
];

export default function Register() {
  const [form, setForm] = useState({
    name: '', email: '', password: '', confirmPassword: '', phone: '', role: 'user',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const { register, user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => { document.title = 'Create an account — EventHub'; }, []);

  if (!loading && user) return <Navigate to={HOME_FOR[user.role]} replace />;

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((err) => ({ ...err, [name]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();

    // Confirmation is a client-only concept — the API never sees this field.
    if (form.password !== form.confirmPassword) {
      setErrors({ confirmPassword: 'Passwords do not match' });
      return;
    }

    setSubmitting(true);
    setErrors({});

    try {
      const { confirmPassword, ...payload } = form;
      const created = await register(payload);
      toast.success(`Welcome to EventHub, ${created.name.split(' ')[0]}!`);
      navigate(HOME_FOR[created.role], { replace: true });
    } catch (err) {
      if (err.fieldErrors?.length) {
        setErrors(Object.fromEntries(err.fieldErrors.map((f) => [f.field, f.message])));
      }
      toast.error(err.friendlyMessage || 'Could not create your account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Book events in seconds, or start hosting your own"
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormField
          label="Full name" name="name" value={form.name} onChange={change}
          error={errors.name} icon={FiUser} placeholder="Asha Rao"
          autoComplete="name" required
        />

        <FormField
          label="Email" name="email" type="email" value={form.email} onChange={change}
          error={errors.email} icon={FiMail} placeholder="you@example.com"
          autoComplete="email" required
        />

        <FormField
          label="Phone" name="phone" type="tel" value={form.phone} onChange={change}
          error={errors.phone} icon={FiPhone} placeholder="9876543210"
          autoComplete="tel" hint="Optional — used for booking updates"
        />

        <div>
          <FormField
            label="Password" name="password" type="password" value={form.password}
            onChange={change} error={errors.password} icon={FiLock}
            placeholder="••••••••" autoComplete="new-password" required
          />

          {/* Live checklist rather than an error after submitting — people
              fix requirements faster when they can see them being met. */}
          {form.password && (
            <ul className="mt-2 space-y-1">
              {RULES.map((rule) => {
                const met = rule.test(form.password);
                return (
                  <li
                    key={rule.label}
                    className={`flex items-center gap-1.5 text-xs ${met ? 'text-success-500' : 'text-slate-400'}`}
                  >
                    <FiCheck className={`size-3.5 ${met ? '' : 'opacity-30'}`} aria-hidden="true" />
                    {rule.label}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <FormField
          label="Confirm password" name="confirmPassword" type="password"
          value={form.confirmPassword} onChange={change} error={errors.confirmPassword}
          icon={FiLock} placeholder="••••••••" autoComplete="new-password" required
        />

        <fieldset>
          <legend className="label">I want to</legend>
          <div className="grid grid-cols-2 gap-3">
            {[
              { value: 'user', title: 'Attend events', body: 'Browse and book tickets' },
              { value: 'organizer', title: 'Host events', body: 'Create and sell tickets' },
            ].map((opt) => (
              <label
                key={opt.value}
                className={`cursor-pointer rounded-xl border p-3 text-center transition-all ${
                  form.role === opt.value
                    ? 'border-brand-500 bg-brand-500/10'
                    : 'border-slate-300 hover:border-brand-400 dark:border-white/15'
                }`}
              >
                <input
                  type="radio" name="role" value={opt.value}
                  checked={form.role === opt.value} onChange={change} className="sr-only"
                />
                <span className="block text-sm font-medium">{opt.title}</span>
                <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{opt.body}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <button type="submit" disabled={submitting} className="btn-primary w-full">
          {submitting ? <><Spinner size="sm" className="border-white" /> Creating account…</> : 'Create account'}
        </button>

        <p className="text-center text-xs text-slate-400">
          By signing up you agree to our Terms of Service and Privacy Policy.
        </p>
      </form>
    </AuthLayout>
  );
}
