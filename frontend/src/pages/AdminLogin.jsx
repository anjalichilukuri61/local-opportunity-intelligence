import React, { useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { ShieldCheck, AlertCircle, ArrowLeft } from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';

const AdminLogin = () => {
  const { admin, checking, login } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (admin) return <Navigate to="/admin/dashboard" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
    } catch (err) {
      setError(err.response?.data?.message || 'Network error. Is the server running?');
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-xl shadow-xl p-8 space-y-5">
        <div className="text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-primary-600" />
          <h1 className="mt-2 text-2xl font-bold text-gray-900">Admin Sign In</h1>
          <p className="text-sm text-gray-500">OpportunityHub administrators only</p>
        </div>
        {error && (
          <div role="alert" className="rounded-md bg-red-50 p-3 flex gap-2 text-sm text-red-800">
            <AlertCircle className="h-5 w-5 flex-shrink-0" />{error}
          </div>
        )}
        <label className="block text-sm font-medium text-gray-700">
          Admin email
          <input type="email" required autoComplete="username" value={email}
            onChange={(e) => setEmail(e.target.value)} className="mt-1 input-field" />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Password
          <input type="password" required autoComplete="current-password" value={password}
            onChange={(e) => setPassword(e.target.value)} className="mt-1 input-field" />
        </label>
        <button type="submit" disabled={busy || checking} className="w-full btn btn-primary disabled:opacity-50">
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
        <Link to="/login" className="flex items-center justify-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-500">
          <ArrowLeft className="h-4 w-4" />
          Back to login
        </Link>
      </form>
    </div>
  );
};

export default AdminLogin;
