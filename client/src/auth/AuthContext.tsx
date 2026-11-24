import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, type Credentials } from '../api/auth';
import { ApiError, UNAUTHORIZED_EVENT } from '../lib/http';
import type { User } from '../lib/types';

type AuthStatus = 'checking' | 'signed-in' | 'signed-out';

interface AuthState {
  status: AuthStatus;
  user: User | undefined;
  signIn(credentials: Credentials): Promise<void>;
  register(credentials: Credentials): Promise<void>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User>();
  const [status, setStatus] = useState<AuthStatus>('checking');

  const accept = useCallback((next: User | undefined) => {
    setUser(next);
    setStatus(next ? 'signed-in' : 'signed-out');
  }, []);

  useEffect(() => {
    authApi
      .me()
      .then(accept)
      .catch((error) => {
        if (!(error instanceof ApiError) || error.status !== 401) console.error(error);
        accept(undefined);
      });

    const onUnauthorized = () => accept(undefined);
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [accept]);

  const value = useMemo<AuthState>(
    () => ({
      status,
      user,
      signIn: async (credentials) => accept(await authApi.login(credentials)),
      register: async (credentials) => accept(await authApi.register(credentials)),
      signOut: async () => {
        await authApi.logout();
        accept(undefined);
      },
    }),
    [status, user, accept],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>.');
  return context;
}
