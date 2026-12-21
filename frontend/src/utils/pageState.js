// Remembers where the person was, so leaving a page and coming back does not reset it.
import { useEffect, useRef } from 'react';

let opportunitiesSearch = '';
let dashboardTab = 'overview';
const scrollPositions = new Map();

export const rememberOpportunitiesSearch = (search) => { opportunitiesSearch = search; };
// The Opportunities link in the menu returns to the last search and page
export const getOpportunitiesLink = () => `/opportunities${opportunitiesSearch ? `?${opportunitiesSearch}` : ''}`;

export const rememberDashboardTab = (tab) => { dashboardTab = tab; };
export const getDashboardTab = () => dashboardTab;

export const resetPageState = () => {
  opportunitiesSearch = '';
  dashboardTab = 'overview';
  scrollPositions.clear();
};

// Puts the page back where it was scrolled, once its content is on screen
export function useScrollRestore(key, ready) {
  const restored = useRef(false);

  useEffect(() => {
    // Not recorded before the old position is restored, or the page's own reset to the top would overwrite it
    const onScroll = () => { if (restored.current) scrollPositions.set(key, window.scrollY); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [key]);

  useEffect(() => {
    if (!ready || restored.current) return;
    restored.current = true;
    const y = scrollPositions.get(key) || 0;
    if (y) window.scrollTo(0, y);
  }, [ready, key]);
}
