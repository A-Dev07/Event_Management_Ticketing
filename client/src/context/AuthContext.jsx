import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api, { setAccessToken, setAuthFailureHandler } from '@/services/api';

/**
 * Authentication state.
 *
 * Owner: FE1. The session-restore flow and helpers below are complete;
 * Module 3 adds the login/register forms that call them.
 */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Starts true: on boot we don't yet know whether a refresh cookie exists,
  // and rendering routes before that resolves would bounce a signed-in user
  // to /login for a frame.
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  // Let the axios interceptor clear React state when a refresh fails.
  useEffect(() => {
    setAuthFailureHandler(clearSession);
  }, [clearSession]);

  /*
   * Restore the session on page load.
   *
   * The access token is in memory, so a refresh wipes it. The httpOnly cookie
   * survives, so we trade it for a fresh access token before rendering.
   */
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { data } = await api.post('/auth/refresh');
        if (cancelled) return;
        setAccessToken(data.data.accessToken);
        const me = await api.get('/auth/me');
        if (!cancelled) setUser(me.data.data.user ?? me.data.data);
      } catch {
        // No valid cookie — a normal signed-out visitor, not an error.
        if (!cancelled) clearSession();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [clearSession]);

  const login = useCallback(async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    setAccessToken(data.data.accessToken);
    setUser(data.data.user);
    return data.data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    setAccessToken(data.data.accessToken);
    setUser(data.data.user);
    return data.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Even if the server call fails, clear locally — the user asked to leave.
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    setUser,
    isAuthenticated: Boolean(user),
    hasRole: (...roles) => Boolean(user && roles.flat().includes(user.role)),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
