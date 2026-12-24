import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUser, LoginInput } from '@kasirku/shared';
import { ApiClientError, apiFetch } from '@/lib/api';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [userOverride, setUserOverride] = React.useState<AuthUser | null | undefined>(undefined);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        const res = await apiFetch<{ user: AuthUser }>('/api/v1/auth/me');
        return res.user;
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    staleTime: 60_000,
    retry: false,
  });

  // Reset override when fresh server data arrives (except during explicit logout)
  const resolvedUser = userOverride !== undefined ? userOverride : (meQuery.data ?? null);

  const login = React.useCallback(
    async (input: LoginInput): Promise<AuthUser> => {
      const res = await apiFetch<{ user: AuthUser }>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      setUserOverride(res.user);
      queryClient.setQueryData(['auth', 'me'], res.user);
      return res.user;
    },
    [queryClient],
  );

  const logout = React.useCallback(async () => {
    try {
      await apiFetch('/api/v1/auth/logout', { method: 'POST' });
    } finally {
      setUserOverride(null);
      await queryClient.cancelQueries();
      queryClient.setQueryData(['auth', 'me'], null);
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
    }
  }, [queryClient]);

  const refreshAuth = React.useCallback(async () => {
    setUserOverride(undefined);
    await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
  }, [queryClient]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user: resolvedUser,
      isLoading: userOverride === undefined && meQuery.isLoading,
      login,
      logout,
      refreshAuth,
    }),
    [resolvedUser, userOverride, meQuery.isLoading, login, logout, refreshAuth],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam <AuthProvider>.');
  }
  return ctx;
}
