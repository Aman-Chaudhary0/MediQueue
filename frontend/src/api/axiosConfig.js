import axios from "axios";
import {
  clearStoredSession,
  setStoredSession,
} from "./tokenStorage.js";

// Create axios instance
const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
let refreshPromise = null;
const AUTH_ENDPOINTS_WITHOUT_REFRESH = [
  "/auth/login",
  "/auth/register",
  "/auth/verify-otp",
  "/auth/logout",
  "/auth/refresh-token",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/forgot-password-otp",
  "/auth/forgot-password-otp/verify",
];

const isAuthEndpointWithoutRefresh = (url = "") => {
  const pathname = url.split("?")[0].replace(/\/+$/, "");
  return AUTH_ENDPOINTS_WITHOUT_REFRESH.some((endpoint) => pathname.endsWith(endpoint));
};

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // Important: send cookies with requests
  timeout: 10000,
});

export const refreshAccessToken = async () => {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(
        `${API_BASE_URL}/auth/refresh-token`,
        {},
        { withCredentials: true, timeout: 10000 }
      )
      .then((response) => {
        if (response.data?.user) setStoredSession(response.data.user);
        return response.data;
      })
      .catch((error) => {
        if (error.response?.status !== 409) {
          clearStoredSession();
        }
        if (error.response?.status !== 401 && error.response?.status !== 409) {
          console.error("Unable to refresh the authentication session");
        }
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
};

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If 401 and not already retried
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpointWithoutRefresh(originalRequest.url)
    ) {
      originalRequest._retry = true;

      try {
        await refreshAccessToken();

        // Retry original request
        return api(originalRequest);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
