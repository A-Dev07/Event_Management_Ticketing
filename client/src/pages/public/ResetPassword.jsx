import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiLock, FiCheck, FiArrowLeft } from 'react-icons/fi';
import AuthLayout from '@/layouts/AuthLayout';
import FormField from '@/components/FormField';
import { Spinner } from '@/components/Loader';
import api from '@/services/api';

const RULES = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'Contains a letter', test: (p) => /[A-Za-z]/.test(p) },
  { label: 'Contains a number', test: (p) => /[0-9]/.test(p) },
];

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { document.title = 'Choose a new password — EventHub'; }, []);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((err) => ({ ...err, [name]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();

    if (form.password !== form.confirmPassword) {
      setErrors({ confirmPassword: 'Passwords do not match' });
      return;
    }

    setSubmitting(true);
    setErrors({});

    try {
      await api.post('/auth/reset-password', { token, password: form.password });
      /*
       * The reset invalidates every existing session server-side, so there is
       * no token to carry forward — the user must sign in again. Sending them
       * to /login is the honest outcome, not a shortcut.
       */
      toast.success('Password reset. Please sign in with your new password.');
      navigate('/login', { replace: true });
    } catch (err) {
      if (err.fieldErrors?.length) {
        setErrors(Object.fromEntries(err.fieldErrors.map((f) => [f.field, f.message])));
      }
      toast.error(err.friendlyMessage || 'Could not reset your password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Pick something you haven’t used before"
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-medium text-brand-600 hover:underline dark:text-brand-400">
          <FiArrowLeft className="size-3.5" aria-hidden="true" /> Back to sign in
        </Link>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <FormField
            label="New password" name="password" type="password" value={form.password}
            onChange={change} error={errors.password} icon={FiLock}
            placeholder="••••••••" autoComplete="new-password" required
          />

          {form.password && (
            <ul className="mt-2 space-y-1">
              {RULES.map((rule) => {
                const met = rule.test(form.password);
                return (
                  <li key={rule.label} className={`flex items-center gap-1.5 text-xs ${met ? 'text-success-500' : 'text-slate-400'}`}>
                    <FiCheck className={`size-3.5 ${met ? '' : 'opacity-30'}`} aria-hidden="true" />
                    {rule.label}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <FormField
          label="Confirm new password" name="confirmPassword" type="password"
          value={form.confirmPassword} onChange={change} error={errors.confirmPassword}
          icon={FiLock} placeholder="••••••••" autoComplete="new-password" required
        />

        <button type="submit" disabled={submitting} className="btn-primary w-full">
          {submitting ? <><Spinner size="sm" className="border-white" /> Resetting…</> : 'Reset password'}
        </button>
      </form>
    </AuthLayout>
  );
}
