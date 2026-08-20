import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiMail, FiLock } from 'react-icons/fi';
import AuthLayout from '@/layouts/AuthLayout';
import FormField from '@/components/FormField';
import { Spinner } from '@/components/Loader';
import { useAuth } from '@/context/AuthContext';

/** Where each role lands after signing in. */
const HOME_FOR = { admin: '/admin', organizer: '/organizer', user: '/dashboard' };

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const { login, user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => { document.title = 'Log in — EventHub'; }, []);

  // Already signed in — bounce to wherever they were headed.
  if (!loading && user) {
    return <Navigate to={location.state?.from?.pathname || HOME_FOR[user.role]} replace />;
  }

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    // Clear the field's error as soon as they start fixing it.
    setErrors((err) => ({ ...err, [name]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrors({});

    try {
      const signedIn = await login(form);
      toast.success(`Welcome back, ${signedIn.name.split(' ')[0]}!`);
      navigate(location.state?.from?.pathname || HOME_FOR[signedIn.role], { replace: true });
    } catch (err) {
      // The API returns field-level errors for validation failures and a
      // single message for bad credentials — surface whichever came back.
      if (err.fieldErrors?.length) {
        setErrors(Object.fromEntries(err.fieldErrors.map((f) => [f.field, f.message])));
      }
      toast.error(err.friendlyMessage || 'Could not sign you in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to manage your bookings and tickets"
      footer={
        <>
          Don’t have an account?{' '}
          <Link to="/register" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormField
          label="Email"
          name="email"
          type="email"
          value={form.email}
          onChange={change}
          error={errors.email}
          icon={FiMail}
          placeholder="you@example.com"
          autoComplete="email"
          required
        />

        <div>
          <FormField
            label="Password"
            name="password"
            type="password"
            value={form.password}
            onChange={change}
            error={errors.password}
            icon={FiLock}
            placeholder="••••••••"
            autoComplete="current-password"
            required
          />
          <div className="mt-2 text-right">
            <Link to="/forgot-password" className="text-xs text-brand-600 hover:underline dark:text-brand-400">
              Forgot password?
            </Link>
          </div>
        </div>

        <button type="submit" disabled={submitting} className="btn-primary w-full">
          {submitting ? <><Spinner size="sm" className="border-white" /> Signing in…</> : 'Sign in'}
        </button>
      </form>

      {/* Demo credentials — remove before a real launch. */}
      {import.meta.env.DEV && (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-3 text-xs dark:border-white/15">
          <p className="mb-2 font-medium text-slate-500 dark:text-slate-400">Demo accounts</p>
          <div className="space-y-1">
            {[
              ['user@eventhub.test', 'User@123'],
              ['organizer@eventhub.test', 'Organizer@123'],
              ['admin@eventhub.test', 'Admin@123'],
            ].map(([email, password]) => (
              <button
                key={email}
                type="button"
                onClick={() => setForm({ email, password })}
                className="block w-full rounded-lg px-2 py-1 text-left text-slate-500 transition-colors hover:bg-slate-100 hover:text-brand-600 dark:text-slate-400 dark:hover:bg-white/5"
              >
                {email}
              </button>
            ))}
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
