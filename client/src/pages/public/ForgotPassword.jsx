import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiMail, FiArrowLeft, FiCheckCircle } from 'react-icons/fi';
import AuthLayout from '@/layouts/AuthLayout';
import FormField from '@/components/FormField';
import { Spinner } from '@/components/Loader';
import api from '@/services/api';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => { document.title = 'Reset your password — EventHub'; }, []);

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch (err) {
      // The endpoint returns 200 even for unknown addresses, so anything
      // reaching here is a rate limit or a genuine outage.
      setError(err.friendlyMessage || 'Could not send the reset email');
    } finally {
      setSubmitting(false);
    }
  };

  /*
   * The confirmation never says whether the address had an account — that
   * would let anyone test which emails are registered. It reads the same
   * either way, matching the API's deliberately generic response.
   */
  if (sent) {
    return (
      <AuthLayout title="Check your inbox">
        <div className="text-center">
          <FiCheckCircle className="mx-auto mb-4 size-12 text-success-500" aria-hidden="true" />

          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            If an account exists for <strong className="break-all">{email}</strong>, we’ve sent a
            link to reset your password. It expires in 30 minutes.
          </p>

          <p className="mt-4 text-xs text-slate-400">
            Nothing arrived? Check your spam folder, or try again in a few minutes.
          </p>

          <Link to="/login" className="btn-outline mt-6 w-full">
            <FiArrowLeft className="size-4" aria-hidden="true" /> Back to sign in
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your email and we’ll send you a reset link"
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-medium text-brand-600 hover:underline dark:text-brand-400">
          <FiArrowLeft className="size-3.5" aria-hidden="true" /> Back to sign in
        </Link>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormField
          label="Email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => { setEmail(e.target.value); setError(''); }}
          error={error}
          icon={FiMail}
          placeholder="you@example.com"
          autoComplete="email"
          required
        />

        <button type="submit" disabled={submitting} className="btn-primary w-full">
          {submitting ? <><Spinner size="sm" className="border-white" /> Sending…</> : 'Send reset link'}
        </button>
      </form>
    </AuthLayout>
  );
}
