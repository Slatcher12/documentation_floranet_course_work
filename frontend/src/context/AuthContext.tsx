import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from '../api/client';
import { CardInfo, User } from '../api/types';

interface MeResponse {
  user: User;
  card: CardInfo;
  unreadNotifications: number;
}

interface AuthState {
  user: User | null;
  card: CardInfo | null;
  unread: number;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (data: { email: string; password: string; fullName: string; phone?: string }) => Promise<User>;
  logout: () => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) {
      setMe(null);
      return;
    }
    try {
      setMe(await api.get<MeResponse>('/me'));
    } catch {
      setMe(null);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
    const onLogout = () => setMe(null);
    window.addEventListener('floranet:logout', onLogout);
    // Періодично оновлюємо лічильник сповіщень.
    const timer = setInterval(() => tokenStore.get() && refresh(), 30_000);
    return () => {
      window.removeEventListener('floranet:logout', onLogout);
      clearInterval(timer);
    };
  }, [refresh]);

  const login = async (email: string, password: string) => {
    const res = await api.post<{ token: string; user: User }>('/auth/login', { email, password });
    tokenStore.set(res.token);
    await refresh();
    return res.user;
  };

  const register = async (data: { email: string; password: string; fullName: string; phone?: string }) => {
    const res = await api.post<{ token: string; user: User }>('/auth/register', data);
    tokenStore.set(res.token);
    await refresh();
    return res.user;
  };

  const logout = () => {
    tokenStore.set(null);
    setMe(null);
  };

  return (
    <AuthContext.Provider
      value={{ user: me?.user ?? null, card: me?.card ?? null, unread: me?.unreadNotifications ?? 0, loading, login, register, logout, refresh }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
