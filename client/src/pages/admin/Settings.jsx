import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { FiPlus, FiTrash2, FiTag, FiServer, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';
import FormField from '@/components/FormField';
import { Spinner } from '@/components/Loader';
import api from '@/services/api';
import { categoryService } from '@/services/event.service';
import { useApi } from '@/hooks/useApi';

/**
 * Admin settings.
 *
 * Deliberately limited to what actually has a backend: categories and coupons.
 * Toggles for things the server doesn't read would be a lie in the UI.
 */
export default function AdminSettings() {
  const [tab, setTab] = useState('categories');

  useEffect(() => { document.title = 'Settings — EventHub'; }, []);

  return (
    <div className="max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl">Settings</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Platform configuration.</p>
      </header>

      <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/5" role="tablist">
        {[
          { key: 'categories', label: 'Categories' },
          { key: 'coupons', label: 'Coupons' },
          { key: 'system', label: 'System' },
        ].map((t) => (
          <button
            key={t.key} type="button" role="tab" aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`flex-1 rounded-lg px-4 py-2 text-sm transition-colors ${
              tab === t.key ? 'bg-white font-medium shadow-sm dark:bg-white/10' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'categories' && <Categories />}
      {tab === 'coupons' && <Coupons />}
      {tab === 'system' && <SystemInfo />}
    </div>
  );
}

function Categories() {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const { data: categories, refetch } = useApi(() => categoryService.list(), []);

  const add = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    setBusy(true);
    try {
      await api.post('/categories', { name: name.trim() });
      toast.success('Category added');
      setName('');
      refetch();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not add the category');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (cat) => {
    if (!window.confirm(`Delete "${cat.name}"?`)) return;

    try {
      await api.delete(`/categories/${cat._id}`);
      toast.success('Category deleted');
      refetch();
    } catch (err) {
      // Refused while events still reference it.
      toast.error(err.friendlyMessage || 'Could not delete this category');
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="card flex gap-2">
        <input
          value={name} onChange={(e) => setName(e.target.value)}
          placeholder="New category name" aria-label="New category name" className="input"
        />
        <button type="submit" disabled={busy} className="btn-primary shrink-0">
          {busy ? <Spinner size="sm" className="border-white" /> : <FiPlus className="size-4" aria-hidden="true" />}
          Add
        </button>
      </form>

      <div className="card p-0">
        <ul className="divide-y divide-slate-200 dark:divide-white/10">
          {categories?.map((c) => (
            <li key={c._id} className="flex items-center gap-3 px-5 py-3">
              <FiTag className="size-4 shrink-0 text-brand-500" aria-hidden="true" />
              <span className="flex-1 text-sm">{c.name}</span>
              <span className="font-mono text-xs text-slate-400">{c.slug}</span>
              <button
                type="button" onClick={() => remove(c)}
                className="btn-ghost p-1.5 text-danger-500" aria-label={`Delete ${c.name}`}
              >
                <FiTrash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-xs text-slate-400">
        A category can’t be deleted while events still use it — reassign those events first.
      </p>
    </div>
  );
}

function Coupons() {
  const [form, setForm] = useState({ code: '', type: 'percentage', value: '', validUntil: '' });
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  const { data, refetch } = useApi(async () => {
    const res = await api.get('/coupons');
    return res.data.data;
  }, []);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((err) => ({ ...err, [name]: undefined }));
  };

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});

    try {
      await api.post('/coupons', {
        code: form.code.trim().toUpperCase(),
        type: form.type,
        value: Number(form.value),
        validUntil: form.validUntil,
      });
      toast.success('Coupon created');
      setForm({ code: '', type: 'percentage', value: '', validUntil: '' });
      refetch();
    } catch (err) {
      if (err.fieldErrors?.length) {
        setErrors(Object.fromEntries(err.fieldErrors.map((f) => [f.field, f.message])));
      }
      toast.error(err.friendlyMessage || 'Could not create the coupon');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (coupon) => {
    if (!window.confirm(`Delete coupon ${coupon.code}?`)) return;

    try {
      const res = await api.delete(`/coupons/${coupon._id}`);
      toast.success(res.data.message);
      refetch();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not delete this coupon');
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={create} className="card space-y-4">
        <h2 className="text-lg">New coupon</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Code" name="code" value={form.code} onChange={change}
            error={errors.code} placeholder="EARLY20" required
          />

          <div>
            <label htmlFor="coupon-type" className="label">Type</label>
            <select id="coupon-type" name="type" value={form.type} onChange={change} className="input">
              <option value="percentage">Percentage off</option>
              <option value="fixed">Fixed amount off</option>
            </select>
          </div>

          <FormField
            label={form.type === 'percentage' ? 'Percent off' : 'Amount off (₹)'}
            name="value" type="number" min="1" value={form.value} onChange={change}
            error={errors.value} required
          />

          <FormField
            label="Valid until" name="validUntil" type="date"
            value={form.validUntil} onChange={change} error={errors.validUntil} required
          />
        </div>

        <button type="submit" disabled={busy} className="btn-primary">
          {busy ? <><Spinner size="sm" className="border-white" /> Creating…</> : 'Create coupon'}
        </button>
      </form>

      <div className="card p-0">
        {(data?.length ?? 0) === 0 ? (
          <p className="p-6 text-center text-sm text-slate-400">No coupons yet.</p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-white/10">
            {data.map((c) => {
              const expired = new Date(c.validUntil) < new Date();

              return (
                <li key={c._id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className="font-mono text-sm font-semibold">{c.code}</span>

                  <span className="rounded-full bg-brand-500/15 px-2 py-0.5 text-xs text-brand-600 dark:text-brand-400">
                    {c.type === 'percentage' ? `${c.value}% off` : `₹${c.value} off`}
                  </span>

                  {(expired || !c.isActive) && (
                    <span className="rounded-full bg-danger-500/15 px-2 py-0.5 text-xs text-danger-500">
                      {expired ? 'expired' : 'inactive'}
                    </span>
                  )}

                  <span className="text-xs text-slate-400">used {c.usedCount}×</span>

                  <button
                    type="button" onClick={() => remove(c)}
                    className="btn-ghost ml-auto p-1.5 text-danger-500" aria-label={`Delete ${c.code}`}
                  >
                    <FiTrash2 className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function SystemInfo() {
  const { data: health } = useApi(async () => {
    const res = await api.get('/health');
    return res.data.data;
  }, []);

  const rows = [
    ['API status', health?.status ?? '…', health?.status === 'ok'],
    ['Environment', health?.env ?? '…', true],
    ['Uptime', health ? `${Math.floor(health.uptime / 60)} min` : '…', true],
  ];

  return (
    <div className="space-y-4">
      <div className="card">
        <h2 className="mb-4 flex items-center gap-2 text-lg">
          <FiServer className="size-4" aria-hidden="true" /> System
        </h2>

        <dl className="space-y-3 text-sm">
          {rows.map(([label, value, good]) => (
            <div key={label} className="flex items-center justify-between">
              <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="flex items-center gap-2 font-medium">
                {good
                  ? <FiCheckCircle className="size-4 text-success-500" aria-hidden="true" />
                  : <FiAlertCircle className="size-4 text-danger-500" aria-hidden="true" />}
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="card">
        <h2 className="mb-2 text-lg">Integrations</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Stripe, Cloudinary and email are configured through server environment
          variables, not here. The API prints which are live at boot —
          check the server logs for a line beginning <code className="rounded bg-black/10 px-1">integrations</code>.
        </p>
      </div>
    </div>
  );
}
