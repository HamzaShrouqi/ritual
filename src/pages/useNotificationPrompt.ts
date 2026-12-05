import { useEffect, useState } from 'react';
import { getPermission, isIOS, isNative, isStandalone, requestPermission, type Permission } from '../lib/notify';
import { go } from '../state/nav';
import { useStore } from '../state/store';

const DISMISS_KEY = 'ritual:notif-prompt-dismissed';

/** Shared permission state for the Today prompt and Settings. */
export function usePermission() {
  const [perm, setPerm] = useState<Permission>('default');
  useEffect(() => {
    let alive = true;
    const check = () => getPermission().then((p) => alive && setPerm(p));
    check();
    document.addEventListener('visibilitychange', check);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return [perm, setPerm] as const;
}

/** On iPhone, Safari only allows notifications once the app is on the Home Screen. */
export const needsInstallFirst = () => !isNative() && isIOS() && !isStandalone();

export function useNotificationPrompt() {
  const { showToast } = useStore();
  const [perm, setPerm] = usePermission();
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(DISMISS_KEY) === '1'; } catch { return false; }
  });
  const dismiss = () => {
    setDismissed(true);
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* ignore */ }
  };
  const enable = async () => {
    if (needsInstallFirst() || perm === 'unsupported') {
      go('settings');
      return;
    }
    const p = await requestPermission();
    setPerm(p);
    if (p === 'granted') {
      showToast('Reminders are on. You can change times in Settings.');
      dismiss();
    } else showToast('Reminders are off. You can turn them on later in Settings.');
  };
  return { show: perm === 'default' && !dismissed, enable, dismiss };
}
