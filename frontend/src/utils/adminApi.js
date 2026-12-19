import axios from 'axios';

// Separate from the user client: the admin session is its own token.
// sessionStorage is cleared when the tab is closed.
export const ADMIN_TOKEN = 'adminToken';

const adminApi = axios.create({ baseURL: import.meta.env.VITE_API_URL + '/api' });

adminApi.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(ADMIN_TOKEN);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired or revoked session sends the admin back to the sign-in page
adminApi.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401 && !error.config.url.endsWith('/admin/login')) {
    sessionStorage.removeItem(ADMIN_TOKEN);
    window.dispatchEvent(new Event('admin-signed-out'));
  }
  return Promise.reject(error);
});

export default adminApi;
