import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { api, tokenStore, userStore } from '../api/client';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => (tokenStore.get() ? userStore.get() : null));

  const value = useMemo<AuthContextValue>(() => {
    const apply = (token: string, u: User) => {
      tokenStore.set(token);
      userStore.set(u);
      setUser(u);
    };
    return {
      user,
      isAdmin: user?.role === 'admin',
      login: async (email, password) => {
        const { token, user: u } = await api.login({ email, password });
        apply(token, u);
      },
      register: async (name, email, password) => {
        const { token, user: u } = await api.register({ name, email, password });
        apply(token, u);
      },
      logout: () => {
        tokenStore.clear();
        userStore.clear();
        setUser(null);
      },
    };
  }, [user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
