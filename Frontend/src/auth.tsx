import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

type AuthUser = {
  id: string;
  name: string;
  search_name: string | null;
  email: string;
  role: string;
};

type AuthContextValue = {
  user: AuthUser | null;
  accessToken: string | null;
  provider: string | null;
  login: (payload: { user: AuthUser; accessToken: string; provider: string }) => void;
  logout: () => void;
  authFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
};

const STORAGE_KEY = 'appdeploy.auth.user';

type StoredAuth = {
  user: AuthUser;
  accessToken: string;
  provider: string;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<StoredAuth | null>(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as StoredAuth;
    } catch {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
  });

  const user = auth?.user || null;
  const accessToken = auth?.accessToken || null;
  const provider = auth?.provider || null;

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken,
      provider,
      login: (payload) => {
        setAuth(payload);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      },
      logout: () => {
        setAuth(null);
        localStorage.removeItem(STORAGE_KEY);
      },
      authFetch: (input, init) => {
        const nextHeaders = new Headers(init?.headers || {});
        if (accessToken) {
          nextHeaders.set('Authorization', `Bearer ${accessToken}`);
        }
        return fetch(input, { ...(init || {}), headers: nextHeaders });
      },
    }),
    [user, accessToken, provider],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
