import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { FiSearch, FiSlash, FiCheck, FiTrash2 } from 'react-icons/fi';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { Spinner } from '@/components/Loader';
import { userService } from '@/services/user.service';
import { useApi } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import { useAuth } from '@/context/AuthContext';
import { formatDate, initials } from '@/utils/format';

const ROLE_STYLE = {
  admin: 'bg-danger-500/15 text-danger-500',
  organizer: 'bg-brand-500/15 text-brand-600 dark:text-brand-400',
  user: 'bg-slate-500/15 text-slate-500',
};

/**
 * User management.
 *
 * `roleFilter` is fixed by the caller — /admin/users shows everyone, while
 * /admin/organizers reuses this component pinned to organizers, rather than
 * duplicating the whole table.
 */
export default function AdminUsers({ roleFilter, title, subtitle }) {
  const { user: me } = useAuth();

  const [search, setSearch] = useState('');
  const [role, setRole] = useState(roleFilter ?? '');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(null);

  const debounced = useDebounce(search, 400);

  const { data, loading, refetch } = useApi(
    () => userService.list({
      search: debounced || undefined,
      role: (roleFilter ?? role) || undefined,
      page,
      limit: 20,
    }),
    [debounced, role, roleFilter, page],
  );

  useEffect(() => {
    document.title = `${title ?? 'Users'} — EventHub`;
  }, [title]);

  const toggleStatus = async (u) => {
    setBusy(u._id);
    try {
      await userService.setStatus(u._id, !u.isActive);
      toast.success(u.isActive ? 'Account deactivated' : 'Account activated');
      refetch();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not update this account');
    } finally {
      setBusy(null);
    }
  };

  const remove = async (u) => {
    if (!window.confirm(`Permanently delete ${u.name} (${u.email})? This cannot be undone.`)) return;

    setBusy(u._id);
    try {
      await userService.remove(u._id);
      toast.success('User deleted');
      refetch();
    } catch (err) {
      // The API refuses to delete the last admin.
      toast.error(err.friendlyMessage || 'Could not delete this user');
    } finally {
      setBusy(null);
    }
  };

  const users = data?.users ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl">{title ?? 'User management'}</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {subtitle ?? 'Everyone with an account on the platform.'}
        </p>
      </header>

      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-0 flex-1">
          <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by name or email…" aria-label="Search users" className="input pl-10"
          />
        </div>

        {!roleFilter && (
          <select
            value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}
            aria-label="Filter by role" className="input w-auto"
          >
            <option value="">All roles</option>
            <option value="user">Users</option>
            <option value="organizer">Organizers</option>
            <option value="admin">Admins</option>
          </select>
        )}
      </div>

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center"><Spinner size="lg" /></div>
      ) : users.length === 0 ? (
        <EmptyState icon="👥" title="No users found" message="Try a different search or filter." />
      ) : (
        <>
          <div className="card overflow-x-auto p-0">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wider text-slate-400 dark:border-white/10">
                <tr>
                  <th className="px-5 py-3 font-medium">User</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">Joined</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {users.map((u) => {
                  const isMe = u._id === me?._id;

                  return (
                    <tr key={u._id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {u.avatar ? (
                            <img src={u.avatar} alt="" className="size-9 rounded-full object-cover" />
                          ) : (
                            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-600 to-accent-500 text-xs font-semibold text-white">
                              {initials(u.name)}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {u.name}
                              {isMe && <span className="ml-1.5 text-xs text-slate-400">(you)</span>}
                            </p>
                            <p className="truncate text-xs text-slate-400">{u.email}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${ROLE_STYLE[u.role]}`}>
                          {u.role}
                        </span>
                      </td>

                      <td className="px-5 py-3 text-slate-500 dark:text-slate-400">{formatDate(u.createdAt)}</td>

                      <td className="px-5 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          u.isActive ? 'bg-success-500/15 text-success-500' : 'bg-danger-500/15 text-danger-500'
                        }`}>
                          {u.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </td>

                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1">
                          {/*
                            The API blocks an admin from disabling or deleting
                            themselves; disabling the buttons makes that rule
                            visible instead of surfacing it as an error.
                          */}
                          <button
                            type="button" onClick={() => toggleStatus(u)}
                            disabled={isMe || busy === u._id}
                            title={isMe ? 'You cannot change your own status' : u.isActive ? 'Deactivate' : 'Activate'}
                            className="btn-ghost p-2 text-xs disabled:opacity-30"
                          >
                            {busy === u._id ? <Spinner size="sm" />
                              : u.isActive ? <FiSlash className="size-4" /> : <FiCheck className="size-4" />}
                          </button>

                          <button
                            type="button" onClick={() => remove(u)}
                            disabled={isMe || busy === u._id}
                            title={isMe ? 'You cannot delete your own account' : 'Delete'}
                            className="btn-ghost p-2 text-xs text-danger-500 disabled:opacity-30"
                          >
                            <FiTrash2 className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination page={data.meta.page} totalPages={data.meta.totalPages} onChange={setPage} className="mt-8" />
        </>
      )}
    </div>
  );
}
