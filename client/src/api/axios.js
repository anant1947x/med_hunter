import axios from "axios";

// In dev: Vite proxy handles /api → localhost:8080
// In prod: VITE_API_URL = https://your-render-backend.onrender.com/api
const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
});

// Attach token to every request automatically
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// On 401, clear storage and redirect
API.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export default API;
