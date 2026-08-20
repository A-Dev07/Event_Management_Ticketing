import axios from 'axios';

/**
 * The single axios instance. Every request in the app goes through this —
 * never call axios directly, or it will miss auth headers and refresh logic.
 *
 * Access token lives in module memory, not localStorage. localStorage is
 * readable by any injected script, so a single XSS leaks a token that stays
 * valid for its full lifetime. Memory dies with the tab; the httpOnly refresh
 * cookie restores the session on reload.
 */
let accessToken = null;

export const setAccessToken = (token) => { accessToken = token; };
export const getAccessToken = () => accessToken;

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  // Without this the refresh cookie is never sent and sessions die on reload.
  withCredentials: true,
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  // Let the browser set the multipart boundary for file uploads.
  if (config.data instanceof FormData) delete config.headers['Content-Type'];
  return config;
});

/*
 * Refresh handling.
 *
 * If five requests 401 at once, we must refresh only once — otherwise each
 * fires its own refresh, and whichever finishes last invalidates the tokens
 * the others just received. Queue the rest behind the first attempt.
 */
let refreshing = null;
let queue = [];

const flushQueue = (error, token = null) => {
  queue.forEach(({ resolve, reject }) => (error ? reject(error) : resolve(token)));
  queue = [];
};

/** Set by AuthProvider so the interceptor can clear app state on hard failure. */
let onAuthFailure = () => {};
export const setAuthFailureHandler = (fn) => { onAuthFailure = fn; };

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { response, config } = error;

    if (!response) {
      // Network error, CORS rejection, or timeout — no response at all.
      return Promise.reject(
        Object.assign(error, {
          friendlyMessage:
            error.code === 'ECONNABORTED'
              ? 'The server took too long to respond. Please try again.'
              : 'Cannot reach the server. Check your connection.',
        }),
      );
    }

    const isAuthRoute = config.url?.includes('/auth/login') || config.url?.includes('/auth/refresh');

    if (response.status === 401 && !config._retry && !isAuthRoute) {
      config._retry = true;

      if (refreshing) {
        // A refresh is already in flight — wait for it, then retry.
        return new Promise((resolve, reject) => queue.push({ resolve, reject }))
          .then((token) => {
            config.headers.Authorization = `Bearer ${token}`;
            return api(config);
          });
      }

      refreshing = api
        .post('/auth/refresh')
        .then(({ data }) => {
          const token = data.data.accessToken;
          setAccessToken(token);
          flushQueue(null, token);
          return token;
        })
        .catch((err) => {
          // Refresh token is gone or expired — the session is genuinely over.
          flushQueue(err);
          setAccessToken(null);
          onAuthFailure();
          throw err;
        })
        .finally(() => { refreshing = null; });

      const token = await refreshing;
      config.headers.Authorization = `Bearer ${token}`;
      return api(config);
    }

    // Surface the backend's message so components can display it directly.
    error.friendlyMessage = response.data?.message || 'Something went wrong';
    error.fieldErrors = response.data?.errors || null;
    error.errorCode = response.data?.code || null;

    return Promise.reject(error);
  },
);

export default api;
