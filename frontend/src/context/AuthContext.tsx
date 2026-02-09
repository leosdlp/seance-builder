import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { apiClient } from '../api/client';
import type { Tokens, User } from '../api/types';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  login: (args: { email: string; motDePasse: string }) => Promise<void>;
  register: (args: { prenom: string; email: string; motDePasse: string }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_STORAGE_KEY = 'sb_tokens';

function readStoredTokens(): Tokens | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const raw = window.localStorage.getItem(TOKEN_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as Tokens;
  } catch (error) {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [tokens, setTokens] = useState<Tokens | null>(() => readStoredTokens());
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  useEffect(() => {
    apiClient.setTokens(tokens);
    if (typeof window === 'undefined') {
      return;
    }
    if (tokens) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  }, [tokens]);

  const clearSession = useCallback(async () => {
    if (tokens?.refreshToken) {
      try {
        await apiClient.post('/auth/logout', { refreshToken: tokens.refreshToken }, { auth: false });
      } catch (error) {
        // Ignore network/logout errors
      }
    }
    setTokens(null);
    setUser(null);
    setStatus('unauthenticated');
  }, [tokens]);

  useEffect(() => {
    apiClient.setHooks({
      onLogout: () => {
        clearSession();
      },
      onTokenRefresh: (newAccessToken) => {
        setTokens((prev) => (prev ? { ...prev, accessToken: newAccessToken } : prev));
      },
    });
  }, [clearSession]);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      if (!tokens) {
        setUser(null);
        setStatus('unauthenticated');
        return;
      }

      setStatus('loading');
      try {
        const data = await apiClient.get<{ user: User }>('/auth/me');
        if (!cancelled) {
          setUser(data.user);
          setStatus('authenticated');
        }
      } catch (error) {
        if (!cancelled) {
          await clearSession();
        }
      }
    }

    bootstrap();

    return () => {
      cancelled = true;
    };
  }, [tokens, clearSession]);

  const login = useCallback(async ({ email, motDePasse }: { email: string; motDePasse: string }) => {
    const data = await apiClient.post<{ user: User; accessToken: string; refreshToken: string }>(
      '/auth/login',
      { email, motDePasse },
      { auth: false },
    );
    setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    setUser(data.user);
    setStatus('authenticated');
  }, []);

  const register = useCallback(
    async ({ prenom, email, motDePasse }: { prenom: string; email: string; motDePasse: string }) => {
      const data = await apiClient.post<{ user: User; accessToken: string; refreshToken: string }>(
        '/auth/register',
        { prenom, email, motDePasse },
        { auth: false },
      );
      setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
      setUser(data.user);
      setStatus('authenticated');
    },
    [],
  );

  const logout = useCallback(async () => {
    await clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      status,
      login,
      register,
      logout,
    }),
    [user, status, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
