import React, { createContext, useContext, useEffect, useState } from 'react';
import adminApi, { ADMIN_TOKEN } from '../utils/adminApi';

const AdminAuthContext = createContext(null);

export const AdminAuthProvider = ({ children }) => {
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(() => !!sessionStorage.getItem(ADMIN_TOKEN));

  useEffect(() => {
    const signedOut = () => setAdmin(null);
    window.addEventListener('admin-signed-out', signedOut);
    // The server, not the browser, decides whether a stored session is still valid
    if (sessionStorage.getItem(ADMIN_TOKEN)) {
      adminApi.get('/admin/me')
        .then((res) => setAdmin(res.data))
        .catch(() => {})
        .finally(() => setChecking(false));
    }
    return () => window.removeEventListener('admin-signed-out', signedOut);
  }, []);

  const login = async (email, password) => {
    const { data } = await adminApi.post('/admin/login', { email, password });
    sessionStorage.setItem(ADMIN_TOKEN, data.token);
    setAdmin(data.admin);
  };

  const logout = async () => {
    try { await adminApi.post('/admin/logout'); } catch { /* signing out locally anyway */ }
    sessionStorage.removeItem(ADMIN_TOKEN);
    setAdmin(null);
  };

  return (
    <AdminAuthContext.Provider value={{ admin, checking, login, logout }}>
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = () => useContext(AdminAuthContext);
