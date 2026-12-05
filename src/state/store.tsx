/**
 * The app's single source of truth. Holds the state, saves every change to
 * the phone, keeps "today" correct as midnight passes, and offers a small
 * toast for feedback.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { todayKey, type DateKey } from '../lib/dates';
import { load, requestPersistence, save, STORAGE_KEY } from '../lib/storage';
import type { AppState } from '../lib/types';

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

interface Store {
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  replace: (s: AppState) => void;
  today: DateKey;
  now: Date;
  toast: Toast | null;
  showToast: (text: string, action?: Toast['action']) => void;
  dismissToast: () => void;
}

const Ctx = createContext<Store | null>(null);

/**
 * "Today" as a date key, re-checked every 30 s and whenever the app comes
 * back to the foreground — so the dashboard rolls over at midnight and
 * follows the phone if it changes timezone.
 */
function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = window.setInterval(tick, 30_000);
    const onVis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', tick);
    };
  }, []);
  return now;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(load);
  const [toast, setToast] = useState<Toast | null>(null);
  const now = useClock();
  const today = todayKey(now);
  const saveFailed = useRef(false);

  const showToast = useCallback((text: string, action?: Toast['action']) => {
    setToast({ id: Date.now(), text, action });
  }, []);

  // Save after every change.
  useEffect(() => {
    const ok = save(state);
    if (!ok && !saveFailed.current) showToast('Couldn’t save on this device. Please export a backup from Settings.');
    saveFailed.current = !ok;
  }, [state, showToast]);

  // If the app is open in two tabs, keep them in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) setState(load());
    };
    window.addEventListener('storage', onStorage);
    requestPersistence();
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), toast.action ? 5000 : 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  const update = useCallback((fn: (s: AppState) => AppState) => setState((s) => fn(s)), []);
  const replace = useCallback((s: AppState) => setState(s), []);
  const dismissToast = useCallback(() => setToast(null), []);

  const value = useMemo(
    () => ({ state, update, replace, today, now, toast, showToast, dismissToast }),
    [state, update, replace, today, now, toast, showToast, dismissToast],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
