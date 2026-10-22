import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setUnauthorizedHandler, User } from './api';
import { Notice } from './components/ui';

type Ctx = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
  toast: (msg: string, tone?: 'success' | 'danger' | 'info') => void;
};

const SessionCtx = createContext<Ctx>(null!);
export const useSession = () => useContext(SessionCtx);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<Array<{ id: number; msg: string; tone: 'success' | 'danger' | 'info' }>>([]);

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    api.get<User>('/auth/me').then(setUser).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);

  const toast = useCallback((msg: string, tone: 'success' | 'danger' | 'info' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, msg, tone }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4000);
  }, []);

  const login = async (email: string, password: string) => setUser(await api.post<User>('/auth/login', { email, password }));
  const logout = async () => { await api.post('/auth/logout'); setUser(null); };

  return (
    <SessionCtx.Provider value={{ user, loading, login, logout, setUser, toast }}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map(t => <div key={t.id} className="toast"><Notice tone={t.tone}>{t.msg}</Notice></div>)}
      </div>
    </SessionCtx.Provider>
  );
}
