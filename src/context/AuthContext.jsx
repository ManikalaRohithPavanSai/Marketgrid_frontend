import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { decodeJwt, getToken, isTokenExpired, setToken, setUnauthorizedHandler } from '../api/client';
import { userApi } from '../api/services';
import { sanitizeUser } from '../utils/format';
import { SECURITY_LIMITS, clearClientSessionStorage } from '../utils/security';

const AuthContext = createContext(null);

function buildSessionFromToken(token) {
  if (!token || isTokenExpired(token)) return null;
  const claims = decodeJwt(token);
  if (!claims) return null;
  return {
    token,
    claims,
    userId: claims.userId ?? null,
    email: typeof claims.sub === 'string' ? claims.sub : '',
    role: typeof claims.role === 'string' ? claims.role : 'CUSTOMER',
    vendorId: claims.vendorId ?? null,
  };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => buildSessionFromToken(getToken()));
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [authNotice, setAuthNotice] = useState('');
  const idleTimerRef = useRef(null);
  const expiryTimerRef = useRef(null);

  const logout = useCallback((notice = '') => {
    clearClientSessionStorage();
    setToken(null);
    setSession(null);
    setProfile(null);
    setAuthNotice(notice);
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    if (expiryTimerRef.current) window.clearTimeout(expiryTimerRef.current);
  }, []);

  // Wire global 401 handler from API client
  useEffect(() => {
    setUnauthorizedHandler((msg) => logout(msg));
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Automatic logout when JWT expires
  useEffect(() => {
    if (expiryTimerRef.current) window.clearTimeout(expiryTimerRef.current);
    const exp = session?.claims?.exp;
    if (!exp) return;
    const msLeft = exp * 1000 - Date.now();
    if (msLeft <= 0) {
      logout('Your session has expired. Please sign in again.');
      return;
    }
    expiryTimerRef.current = window.setTimeout(() => {
      logout('Your session has expired. Please sign in again.');
    }, Math.min(msLeft, 2_147_483_647));
    return () => {
      if (expiryTimerRef.current) window.clearTimeout(expiryTimerRef.current);
    };
  }, [session?.claims?.exp, logout]);

  // Idle session timeout (30 minutes of inactivity)
  useEffect(() => {
    if (!session?.token) return;

    const resetIdleTimer = () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        logout('Signed out after 30 minutes of inactivity for your security.');
      }, SECURITY_LIMITS.IDLE_TIMEOUT_MS);
    };

    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));
    resetIdleTimer();

    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      events.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
    };
  }, [session?.token, logout]);

  const refreshProfile = useCallback(async (userIdOverride) => {
    const id = userIdOverride ?? session?.userId;
    if (!id) return null;
    setLoadingProfile(true);
    try {
      const data = await userApi.getById(id);
      const safe = sanitizeUser(data);
      setProfile(safe);
      return safe;
    } catch {
      return null;
    } finally {
      setLoadingProfile(false);
    }
  }, [session?.userId]);

  useEffect(() => {
    if (session?.userId) {
      refreshProfile(session.userId);
    } else {
      setProfile(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.userId]);

  const login = useCallback(async (email, password) => {
    const res = await userApi.login({ email, password });
    if (!res?.token) {
      throw new Error('Authentication server did not return a valid session token.');
    }
    setToken(res.token);
    setAuthNotice('');
    const nextSession = buildSessionFromToken(res.token) || {
      token: res.token,
      claims: decodeJwt(res.token),
      userId: res.userId,
      email,
      role: res.role || 'CUSTOMER',
      vendorId: null,
    };
    setSession(nextSession);
    if (res.userId) {
      try {
        const user = await userApi.getById(res.userId);
        setProfile(sanitizeUser(user));
      } catch {
        // Proceed with JWT claims if profile lookup fails
      }
    }
    return nextSession;
  }, []);

  const register = useCallback(async (name, email, password) => {
    return userApi.register({ name, email, password });
  }, []);

  const clearAuthNotice = useCallback(() => setAuthNotice(''), []);

  const value = useMemo(
    () => ({
      session,
      profile,
      loadingProfile,
      authNotice,
      clearAuthNotice,
      isAuthenticated: Boolean(session?.token),
      login,
      register,
      logout,
      refreshProfile,
    }),
    [session, profile, loadingProfile, authNotice, clearAuthNotice, login, register, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
