import React, { useEffect, useState } from 'react';
import adminService from '../services/adminService';
import { useAdminAuth } from '../context/AdminAuthContext';
import { ADMIN_TOKEN } from '../utils/adminApi';
import { formatDate } from '../utils/helpers';

const EMPTY_NEW = { name: '', email: '', password: '' };
const EMPTY_PASSWORD = { currentPassword: '', newPassword: '' };

const Field = ({ label, ...props }) => (
  <label className="block text-sm font-medium text-gray-700">
    {label}
    <input required className="mt-1 input-field" {...props} />
  </label>
);

const AdminAccounts = () => {
  const { admin: me } = useAdminAuth();
  const [admins, setAdmins] = useState([]);
  const [account, setAccount] = useState(EMPTY_NEW);
  const [passwords, setPasswords] = useState(EMPTY_PASSWORD);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const fail = (error) => setMessage({ ok: false, text: error.response?.data?.message || 'Something went wrong' });
  const load = () => adminService.admins().then(setAdmins).catch(fail);
  useEffect(() => { load(); }, []);

  const run = async (action, text) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ ok: true, text });
      await load();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const create = (e) => {
    e.preventDefault();
    run(async () => { await adminService.createAdmin(account); setAccount(EMPTY_NEW); }, 'Admin account created.');
  };

  const changePassword = (e) => {
    e.preventDefault();
    run(async () => {
      const { token } = await adminService.changePassword(passwords);
      sessionStorage.setItem(ADMIN_TOKEN, token);
      setPasswords(EMPTY_PASSWORD);
    }, 'Password changed.');
  };

  const toggle = (a) => {
    if (a.active && !window.confirm(`Disable ${a.email}? They will be signed out.`)) return;
    run(() => adminService.setActive(a._id, !a.active), a.active ? 'Account disabled.' : 'Account enabled.');
  };

  return (
    <div className="space-y-6">
      {message && (
        <div role="status" className={`rounded-md p-3 text-sm ${message.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {message.text}
        </div>
      )}

      <div className="card divide-y divide-gray-100">
        {admins.map((a) => (
          <div key={a._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900">{a.name}{a._id === me._id && ' (you)'}</p>
              <p className="text-xs text-gray-500 break-all">
                {a.email} · {a.lastLoginAt ? `last sign-in ${formatDate(a.lastLoginAt)}` : 'never signed in'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`px-2 py-0.5 text-xs font-semibold rounded-full ${a.active ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'}`}>
                {a.active ? 'Active' : 'Disabled'}
              </span>
              {a._id !== me._id && (
                <button onClick={() => toggle(a)} disabled={busy} className="text-sm font-medium text-primary-600 hover:underline">
                  {a.active ? 'Disable' : 'Enable'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={create} className="card space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">Add an admin</h2>
          <Field label="Name" value={account.name} onChange={(e) => setAccount({ ...account, name: e.target.value })} />
          <Field label="Email" type="email" autoComplete="off" value={account.email} onChange={(e) => setAccount({ ...account, email: e.target.value })} />
          <Field label="Temporary password (12+ characters)" type="password" autoComplete="new-password" minLength={12}
            value={account.password} onChange={(e) => setAccount({ ...account, password: e.target.value })} />
          <button type="submit" disabled={busy} className="btn btn-primary disabled:opacity-50">Create admin</button>
        </form>

        <form onSubmit={changePassword} className="card space-y-4 self-start">
          <h2 className="text-lg font-semibold text-gray-900">Change your password</h2>
          <Field label="Current password" type="password" autoComplete="current-password"
            value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} />
          <Field label="New password (12+ characters)" type="password" autoComplete="new-password" minLength={12}
            value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} />
          <button type="submit" disabled={busy} className="btn btn-primary disabled:opacity-50">Change password</button>
        </form>
      </div>
    </div>
  );
};

export default AdminAccounts;
