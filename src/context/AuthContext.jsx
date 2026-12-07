import { useCallback, useEffect, useState } from "react";
import { getMe, login as apiLogin, logout as apiLogout } from "../api/auth";
import { getStoredToken, setStoredToken, setUnauthorizedHandler } from "../api/client";
import { AuthContext } from "./authContext";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  const clearSession = useCallback(() => {
    setStoredToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const me = await getMe({ skipAuthRedirect: true });
      setUser(me);
      return me;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;

    let active = true;
    getMe({ skipAuthRedirect: true })
      .then((me) => {
        if (active) setUser(me);
      })
      .catch(() => {
        if (active) clearSession();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [clearSession]);

  const signIn = useCallback(async ({ email, mot_de_passe }) => {
    const session = await apiLogin({ email, mot_de_passe });
    setStoredToken(session.jeton);
    setUser(session.utilisateur);
    return session.utilisateur;
  }, []);

  const signOut = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await apiLogout();
      }
    } catch {
      // Ignore logout errors (e.g. token already expired/revoked)
    } finally {
      clearSession();
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        signIn,
        signOut,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
