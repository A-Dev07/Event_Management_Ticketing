import { useState, useEffect, useRef } from 'react';
import { toast } from 'react-toastify';
import { FiUser, FiPhone, FiLock, FiCamera, FiMail } from 'react-icons/fi';
import FormField from '@/components/FormField';
import { Spinner } from '@/components/Loader';
import { userService } from '@/services/user.service';
import { useAuth } from '@/context/AuthContext';
import { initials } from '@/utils/format';

const MAX_AVATAR_MB = 5;

export default function Profile() {
  const { user, setUser, logout } = useAuth();

  const [form, setForm] = useState({ name: '', phone: '' });
  const [avatar, setAvatar] = useState(null);
  const [preview, setPreview] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [changingPw, setChangingPw] = useState(false);

  const fileRef = useRef(null);

  useEffect(() => { document.title = 'Profile — EventHub'; }, []);

  useEffect(() => {
    if (user) setForm({ name: user.name ?? '', phone: user.phone ?? '' });
  }, [user]);

  // Object URLs leak until revoked; clean up whenever the preview changes.
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pickAvatar = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_AVATAR_MB * 1024 * 1024) {
      toast.error(`Image must be under ${MAX_AVATAR_MB}MB`);
      return;
    }

    setAvatar(file);
    setPreview(URL.createObjectURL(file));
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});

    try {
      const updated = await userService.updateProfile({ ...form, avatar });
      setUser(updated);
      setAvatar(null);
      setPreview(null);
      toast.success('Profile updated');
    } catch (err) {
      if (err.fieldErrors?.length) {
        setErrors(Object.fromEntries(err.fieldErrors.map((f) => [f.field, f.message])));
      }
      toast.error(err.friendlyMessage || 'Could not update your profile');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();

    if (pw.newPassword !== pw.confirmPassword) {
      setPwErrors({ confirmPassword: 'Passwords do not match' });
      return;
    }

    setChangingPw(true);
    setPwErrors({});

    try {
      await userService.changePassword(pw);
      /*
       * Changing the password bumps tokenVersion server-side, which revokes
       * every session including this one. Signing out here is the honest
       * outcome — leaving the user on a dead session would fail their next
       * request with a confusing error.
       */
      toast.success('Password changed. Please sign in again.');
      setTimeout(logout, 1200);
    } catch (err) {
      if (err.fieldErrors?.length) {
        setPwErrors(Object.fromEntries(err.fieldErrors.map((f) => [f.field, f.message])));
      }
      toast.error(err.friendlyMessage || 'Could not change your password');
    } finally {
      setChangingPw(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl">Profile</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Your account details.</p>
      </header>

      <form onSubmit={save} className="card space-y-5">
        <div className="flex items-center gap-5">
          <div className="relative">
            {preview || user?.avatar ? (
              <img src={preview ?? user.avatar} alt="" className="size-20 rounded-full object-cover" />
            ) : (
              <span className="grid size-20 place-items-center rounded-full bg-gradient-to-br from-brand-600 to-accent-500 text-2xl font-semibold text-white">
                {initials(user?.name ?? '')}
              </span>
            )}

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="absolute -bottom-1 -right-1 grid size-8 place-items-center rounded-full bg-brand-600 text-white shadow-lg hover:bg-brand-700"
              aria-label="Change profile picture"
            >
              <FiCamera className="size-4" aria-hidden="true" />
            </button>

            <input
              ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp"
              onChange={pickAvatar} className="sr-only"
            />
          </div>

          <div className="min-w-0">
            <p className="truncate font-medium">{user?.name}</p>
            <p className="flex items-center gap-1.5 truncate text-sm text-slate-500 dark:text-slate-400">
              <FiMail className="size-3.5 shrink-0" aria-hidden="true" /> {user?.email}
            </p>
            <span className="mt-1 inline-block rounded-full bg-brand-500/15 px-2 py-0.5 text-xs capitalize text-brand-600 dark:text-brand-400">
              {user?.role}
            </span>
          </div>
        </div>

        <FormField
          label="Full name" name="name" value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          error={errors.name} icon={FiUser} required
        />

        <FormField
          label="Phone" name="phone" type="tel" value={form.phone}
          onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
          error={errors.phone} icon={FiPhone} placeholder="9876543210"
        />

        <div>
          <span className="label">Email</span>
          <input value={user?.email ?? ''} disabled className="input opacity-60" />
          <p className="mt-1.5 text-xs text-slate-400">Email addresses can’t be changed here — contact support.</p>
        </div>

        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? <><Spinner size="sm" className="border-white" /> Saving…</> : 'Save changes'}
        </button>
      </form>

      <form onSubmit={changePassword} className="card space-y-4">
        <h2 className="text-lg">Change password</h2>

        <FormField
          label="Current password" name="currentPassword" type="password"
          value={pw.currentPassword}
          onChange={(e) => setPw((p) => ({ ...p, currentPassword: e.target.value }))}
          error={pwErrors.currentPassword} icon={FiLock}
          autoComplete="current-password" required
        />

        <FormField
          label="New password" name="newPassword" type="password"
          value={pw.newPassword}
          onChange={(e) => setPw((p) => ({ ...p, newPassword: e.target.value }))}
          error={pwErrors.newPassword} icon={FiLock}
          hint="At least 8 characters, with a letter and a number"
          autoComplete="new-password" required
        />

        <FormField
          label="Confirm new password" name="confirmPassword" type="password"
          value={pw.confirmPassword}
          onChange={(e) => setPw((p) => ({ ...p, confirmPassword: e.target.value }))}
          error={pwErrors.confirmPassword} icon={FiLock}
          autoComplete="new-password" required
        />

        <p className="text-xs text-slate-400">
          Changing your password signs you out everywhere, including this device.
        </p>

        <button type="submit" disabled={changingPw} className="btn-outline">
          {changingPw ? <><Spinner size="sm" /> Changing…</> : 'Change password'}
        </button>
      </form>
    </div>
  );
}
