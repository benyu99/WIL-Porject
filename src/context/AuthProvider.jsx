import { useCallback, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/auth.js';
import { setUnauthorizedHandler, tokenStore } from '../api/client.js';
import { AuthContext } from './authContext.js';

// Old front end demo session key. Cleared so it can never leave a fake session behind.
const DEMO_SESSION_KEY = 'campaign_demo_session';

// Keeps the logged-in user in one place for the whole app.
// The session is the JWT stored by src/api/client.js; the user comes from the API.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Only wait on the API if there is a saved token to check.
  const [loading, setLoading] = useState(() => Boolean(tokenStore.get()));

  useEffect(() => {
    try {
      localStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      // storage unavailable, nothing to clear
    }

    // The API returns 401 when the token has expired: drop the user so the app goes to login.
    setUnauthorizedHandler(() => setUser(null));

    // Restore the session after a page refresh (GET /api/auth/me).
    let cancelled = false;
    authApi
      .getCurrentUser()
      .then((currentUser) => {
        if (!cancelled) setUser(currentUser);
      })
      .catch(() => {
        // Invalid token or server unreachable: continue as logged out.
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const u = await authApi.login(credentials);
    setUser(u);
    return u;
  }, []);

  const register = useCallback(async (details) => {
    const u = await authApi.register(details);
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(() => {
    authApi.logout();
    setUser(null);
    window.location.hash = '#/login';
  }, []);

  const value = useMemo(
    () => ({ user, loading, isAuthenticated: Boolean(user), login, register, logout }),
    [user, loading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
