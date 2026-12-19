import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AdminAuthProvider, useAdminAuth } from '../context/AdminAuthContext';
import AdminLogin from '../pages/AdminLogin';
import Admin from '../pages/Admin';
import LoadingSpinner from './LoadingSpinner';

const AdminOnly = ({ children }) => {
  const { admin, checking } = useAdminAuth();
  if (checking) {
    return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner size="lg" /></div>;
  }
  return admin ? children : <Navigate to="/admin/login" replace />;
};

// Everything under /admin, kept apart from the normal user session
const AdminArea = () => (
  <AdminAuthProvider>
    <Routes>
      <Route path="login" element={<AdminLogin />} />
      <Route path="dashboard" element={<AdminOnly><Admin /></AdminOnly>} />
      <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
    </Routes>
  </AdminAuthProvider>
);

export default AdminArea;
