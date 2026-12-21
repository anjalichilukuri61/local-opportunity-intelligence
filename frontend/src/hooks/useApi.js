import { useState, useEffect, useRef } from 'react';
import api from '../utils/axios';
import { getEntry, isFresh, fetchQuery, STALE_MS } from '../utils/queryCache';

// Data already loaded is shown at once; it is refreshed in the background once it is older
// than staleTime. loading is true only when there is nothing to show yet.
export const useApi = (url, options = {}) => {
  const { staleTime = STALE_MS, ...requestOptions } = options;
  const [data, setData] = useState(() => getEntry(url)?.data ?? null);
  const [loading, setLoading] = useState(() => !getEntry(url));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const latest = useRef(0); // only the newest request may update the page

  const fetchData = async (force = false) => {
    const id = ++latest.current;
    if (getEntry(url)) setRefreshing(true); else setLoading(true);
    try {
      const result = await fetchQuery(url, () => api.get(url, requestOptions).then((res) => res.data), { force });
      if (id !== latest.current) return;
      setData(result);
      setError(null);
    } catch (err) {
      if (id === latest.current) setError(err.response?.data?.message || 'An error occurred');
    } finally {
      if (id === latest.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  useEffect(() => {
    if (!url) return undefined;
    const entry = getEntry(url);
    if (entry) {
      setData(entry.data);
      setLoading(false);
      setError(null);
    }
    if (!isFresh(entry, staleTime)) fetchData();
    return () => { latest.current += 1; };
  }, [url]);

  const refetch = () => {
    fetchData(true);
  };

  return { data, loading, refreshing, error, refetch };
};

export const useMutation = (url, method = 'POST') => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const mutate = async (data) => {
    try {
      setLoading(true);
      setError(null);
      
      let response;
      switch (method.toUpperCase()) {
        case 'POST':
          response = await api.post(url, data);
          break;
        case 'PUT':
          response = await api.put(url, data);
          break;
        case 'DELETE':
          response = await api.delete(url);
          break;
        default:
          throw new Error(`Unsupported method: ${method}`);
      }
      
      return { success: true, data: response.data };
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'An error occurred';
      setError(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setLoading(false);
    }
  };

  return { mutate, loading, error };
};
