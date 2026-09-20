// frontend/src/hooks/useProfile.js
// Loads user profile once, caches in localStorage, refreshes on demand

import { useState, useEffect } from 'react';

const CACHE_KEY = 'userProfile';
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export function useProfile() {
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    // 1. Try localStorage cache first
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        // Use cache if fresh (within 5 min)
        if (parsed._cachedAt && Date.now() - parsed._cachedAt < CACHE_TTL) {
          setProfile(parsed);
          return;
        }
      }
    } catch {}

    // 2. Fetch from API
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const res = await fetch(`${API_URL}/api/auth/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) return;
      const data = await res.json();

      // Save with timestamp
      const toCache = { ...data, _cachedAt: Date.now() };
      localStorage.setItem(CACHE_KEY, JSON.stringify(toCache));
      setProfile(data);
    } catch (err) {
      console.error('Profile fetch error:', err.message);
    }
  };

  const invalidate = () => {
    localStorage.removeItem(CACHE_KEY);
    loadProfile();
  };

  return { profile, invalidate };
}

// Standalone helper — get profile synchronously from cache
export function getCachedProfile() {
  try {
    const cached = localStorage.getItem('userProfile');
    if (cached) return JSON.parse(cached);
  } catch {}
  return null;
}

// Save profile to cache (call this after profile update)
export function saveProfileToCache(profile) {
  try {
    localStorage.setItem('userProfile', JSON.stringify({
      ...profile,
      _cachedAt: Date.now(),
    }));
  } catch {}
}