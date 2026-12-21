import React, { createContext, useContext, useState, useEffect } from 'react';
import { clearCache } from '../utils/queryCache';
import { resetPageState } from '../utils/pageState';

const AuthContext = createContext(null);

const API = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : 'http://localhost:5000/api';

export const AuthProvider = ({ children }) => {
  const [user,            setUser]            = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading,         setLoading]         = useState(true);
  const [error,           setError]           = useState('');

  // On app start — restore session from token
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      fetchProfile(token);
    } else {
      setLoading(false);
      // Wakes a sleeping server while the person types their login details
      fetch(API.replace(/\/api$/, ''), { mode: 'no-cors' }).catch(() => {});
    }
  }, []);

  const fetchProfile = async (token) => {
    try {
      const res = await fetch(`${API}/auth/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const profile = await res.json();
        setUser(profile);
        setIsAuthenticated(true);
        localStorage.setItem('userProfile', JSON.stringify({ ...profile, _cachedAt: Date.now() }));
      } else {
        // Bad token — clear
        localStorage.removeItem('token');
        localStorage.removeItem('userProfile');
      }
    } catch (err) {
      console.error('Profile fetch error:', err.message);
    } finally {
      setLoading(false);
    }
  };

  // ── LOGIN — returns { success, error } ───────────────────
  const login = async ({ email, password }) => {
    try {
      setError('');
      const res = await fetch(`${API}/auth/login`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        const msg = data.message || 'Login failed';
        setError(msg);
        return { success: false, error: msg };
      }

      const { token, ...userData } = data;
      clearCache(); resetPageState(); // never show another person's stored data
      localStorage.setItem('token', token);
      localStorage.setItem('userProfile', JSON.stringify({ ...userData, _cachedAt: Date.now() }));
      setUser(userData);
      setIsAuthenticated(true);

      // The login reply already holds the full profile (skills and interests too)
      return { success: true };
    } catch (err) {
      const msg = 'Network error. Is the server running?';
      setError(msg);
      return { success: false, error: msg };
    }
  };

  // ── REGISTER — returns { success, error } ────────────────
  const register = async ({ name, email, password }) => {
    try {
      setError('');
      const res = await fetch(`${API}/auth/register`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ name, email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        const msg = data.message || 'Registration failed';
        setError(msg);
        return { success: false, error: msg };
      }

      const { token, ...userData } = data;
      clearCache(); resetPageState(); // never show another person's stored data
      localStorage.setItem('token', token);
      localStorage.setItem('userProfile', JSON.stringify({ ...userData, _cachedAt: Date.now() }));
      setUser(userData);
      setIsAuthenticated(true);

      return { success: true };
    } catch (err) {
      const msg = 'Network error. Is the server running?';
      setError(msg);
      return { success: false, error: msg };
    }
  };

  // ── LOGOUT ────────────────────────────────────────────────
  const logout = () => {
    clearCache();
    resetPageState();
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('userProfile');
    setUser(null);
    setIsAuthenticated(false);
    setError('');
  };

  // ── UPDATE USER (called after profile save) ───────────────
  const updateUser = (updatedData) => {
    const merged = { ...user, ...updatedData };
    setUser(merged);
    localStorage.setItem('userProfile', JSON.stringify({ ...merged, _cachedAt: Date.now() }));
  };

  const clearError = () => setError('');

  return (
    <AuthContext.Provider value={{
      user, isAuthenticated, loading, error,
      login, register, logout, updateUser, clearError,
    }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

export default AuthContext;