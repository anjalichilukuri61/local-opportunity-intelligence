import axios from "axios";

// Base URL for backend API
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL + "/api", // /api only here
});

// Add JWT automatically if exists
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token"); // JWT stored as 'token'
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;