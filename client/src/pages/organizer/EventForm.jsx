import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiImage, FiArrowLeft, FiSave, FiAlertTriangle } from 'react-icons/fi';
import FormField from '@/components/FormField';
import { PageLoader, Spinner } from '@/components/Loader';
import { eventService, categoryService } from '@/services/event.service';
import { useApi } from '@/hooks/useApi';

const MAX_IMAGE_MB = 5;

const EMPTY = {
  title: '', description: '', category: '', location: '', venue: '',
  date: '', time: '', price: '', totalSeats: '', lat: '', lng: '',
};

/**
 * Create and edit share one form — the fields are identical, and keeping two
 * copies means validation rules drift apart the first time one changes.
 */
export default function EventForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState(EMPTY);
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  const { data: categories } = useApi(() => categoryService.list(), []);
  const { data: existing, loading } = useApi(
    () => (isEdit ? eventService.get(id) : Promise.resolve(null)),
    [id],
  );

  useEffect(() => {
    document.title = `${isEdit ? 'Edit' : 'Create'} event — EventHub`;
  }, [isEdit]);

  useEffect(() => {
    if (!existing) return;
    setForm({
      title: existing.title ?? '',
      description: existing.description ?? '',
      category: existing.category?._id ?? '',
      location: existing.location ?? '',
      venue: existing.venue ?? '',
      // <input type="date"> only accepts yyyy-mm-dd.
      date: existing.date ? new Date(existing.date).toISOString().slice(0, 10) : '',
      time: existing.time ?? '',
      price: String(existing.price ?? ''),
      totalSeats: String(existing.totalSeats ?? ''),
      lat: existing.coordinates?.lat ?? '',
      lng: existing.coordinates?.lng ?? '',
    });
    setPreview(existing.image ?? null);
  }, [existing]);

  useEffect(() => () => {
    // Only revoke object URLs we created, not remote image URLs.
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview);
  }, [preview]);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((err) => ({ ...err, [name]: undefined }));
  };

  const pickImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      toast.error(`Image must be under ${MAX_IMAGE_MB}MB`);
      return;
    }

    setImage(file);
    setPreview(URL.createObjectURL(file));
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});

    try {
      const payload = { ...form, ...(image ? { image } : {}) };
      const saved = isEdit
        ? await eventService.update(id, payload)
        : await eventService.create(payload);

      toast.success(
        isEdit
          ? saved.status === 'pending'
            ? 'Event updated — it needs re-approval before going live again'
            : 'Event updated'
          : 'Event submitted for approval',
      );
      navigate('/organizer/events');
    } catch (err) {
      if (err.fieldErrors?.length) {
        setErrors(Object.fromEntries(err.fieldErrors.map((f) => [f.field, f.message])));
      }
      toast.error(err.friendlyMessage || 'Could not save the event');
    } finally {
      setSaving(false);
    }
  };

  if (isEdit && loading) return <PageLoader label="Loading event" />;

  return (
    <div className="max-w-3xl space-y-6">
      <Link to="/organizer/events" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-600 dark:text-slate-400">
        <FiArrowLeft className="size-4" aria-hidden="true" /> Back to my events
      </Link>

      <header>
        <h1 className="text-2xl">{isEdit ? 'Edit event' : 'Create an event'}</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {isEdit
            ? 'Changes to the title, description, category or image send the event back for approval.'
            : 'Your event goes live once an admin approves it.'}
        </p>
      </header>

      <form onSubmit={submit} className="card space-y-5" noValidate>
        <div>
          <span className="label">Banner image</span>

          <div
            role="button"
            tabIndex={0}
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
            className="flex cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 transition-colors hover:border-brand-500 dark:border-white/15"
            style={{ minHeight: 160 }}
          >
            {preview ? (
              <img src={preview} alt="" className="max-h-56 w-full object-cover" />
            ) : (
              <div className="p-8 text-center text-sm text-slate-400">
                <FiImage className="mx-auto mb-2 size-8" aria-hidden="true" />
                Click to upload — JPEG, PNG or WebP, up to {MAX_IMAGE_MB}MB
              </div>
            )}
          </div>

          <input
            ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp"
            onChange={pickImage} className="sr-only"
          />
        </div>

        <FormField
          label="Title" name="title" value={form.title} onChange={change}
          error={errors.title} placeholder="Sunburn Arena — Night One" required
        />

        <div>
          <label htmlFor="ev-desc" className="label">
            Description<span className="ml-0.5 text-danger-500" aria-hidden="true">*</span>
          </label>
          <textarea
            id="ev-desc" name="description" value={form.description} onChange={change}
            rows={5} required aria-invalid={Boolean(errors.description)}
            className={`input resize-y ${errors.description ? 'border-danger-500' : ''}`}
            placeholder="What should attendees expect? At least 20 characters."
          />
          {errors.description
            ? <p role="alert" className="mt-1.5 text-xs text-danger-500">{errors.description}</p>
            : <p className="mt-1.5 text-xs text-slate-400">{form.description.length} characters</p>}
        </div>

        <div>
          <label htmlFor="ev-cat" className="label">
            Category<span className="ml-0.5 text-danger-500" aria-hidden="true">*</span>
          </label>
          <select
            id="ev-cat" name="category" value={form.category} onChange={change} required
            className={`input ${errors.category ? 'border-danger-500' : ''}`}
          >
            <option value="">Choose a category…</option>
            {categories?.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
          {errors.category && <p role="alert" className="mt-1.5 text-xs text-danger-500">{errors.category}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Venue" name="venue" value={form.venue} onChange={change}
            error={errors.venue} placeholder="Phoenix Mall Grounds" required />
          <FormField label="City" name="location" value={form.location} onChange={change}
            error={errors.location} placeholder="Pune" required />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Date" name="date" type="date" value={form.date} onChange={change}
            error={errors.date} required />
          <FormField label="Time" name="time" type="time" value={form.time} onChange={change}
            error={errors.time} required />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Price (₹)" name="price" type="number" min="0" step="1"
            value={form.price} onChange={change} error={errors.price}
            hint="Whole rupees. Enter 0 for a free event." required />
          <FormField label="Total seats" name="totalSeats" type="number" min="1"
            value={form.totalSeats} onChange={change} error={errors.totalSeats} required />
        </div>

        {isEdit && existing && existing.totalSeats !== Number(form.totalSeats) && (
          <p className="flex items-start gap-2 rounded-xl bg-warning-500/10 p-3 text-xs text-warning-500">
            <FiAlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {existing.totalSeats - existing.availableSeats} ticket(s) are already sold. Capacity
            can’t be reduced below that.
          </p>
        )}

        <details className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
          <summary className="cursor-pointer text-sm font-medium">Map location (optional)</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <FormField label="Latitude" name="lat" type="number" step="any"
              value={form.lat} onChange={change} error={errors.lat} placeholder="18.5604" />
            <FormField label="Longitude" name="lng" type="number" step="any"
              value={form.lng} onChange={change} error={errors.lng} placeholder="73.9089" />
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Adding coordinates shows a map on the event page and enables “near me” search.
          </p>
        </details>

        <div className="flex gap-3">
          <button type="submit" disabled={saving} className="btn-primary">
            {saving
              ? <><Spinner size="sm" className="border-white" /> Saving…</>
              : <><FiSave className="size-4" aria-hidden="true" /> {isEdit ? 'Save changes' : 'Submit for approval'}</>}
          </button>
          <Link to="/organizer/events" className="btn-ghost">Cancel</Link>
        </div>
      </form>
    </div>
  );
}
