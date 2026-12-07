import { useEffect, useRef } from 'react';
import { markNotified } from '../lib/actions';
import { minutesOf, nowMinutes } from '../lib/dates';
import { isNative, PERMISSION_EVENT, showWebReminder, syncNativeReminders } from '../lib/notify';
import { dueNow, notifiedKey, reminderText } from '../lib/reminders';
import { useStore } from './store';

/** Runs whichever reminder engine fits this device. Mounted once in App. */
export function useReminders() {
  const { state, update, now, today, showToast } = useStore();
  const busy = useRef(false);

  // Native iPhone app: hand iOS the next 14 days of reminders whenever anything changes.
  const nativeKey = isNative()
    ? JSON.stringify([state.onboarded, state.schedule, state.routines, state.customRoutines, state.logs[today], state.mask, state.sound, state.profile.name, today])
    : '';
  const latest = useRef(state);
  latest.current = state;
  useEffect(() => {
    if (!isNative()) return;
    const id = window.setTimeout(() => syncNativeReminders(state), 400);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nativeKey]);

  // Also re-plan when permission is granted, and whenever the app is opened
  // (keeps the 14-day window topped up and picks up changes made in iOS Settings).
  useEffect(() => {
    if (!isNative()) return;
    const resync = () => document.visibilityState === 'visible' && syncNativeReminders(latest.current);
    window.addEventListener(PERMISSION_EVENT, resync);
    document.addEventListener('visibilitychange', resync);
    return () => {
      window.removeEventListener(PERMISSION_EVENT, resync);
      document.removeEventListener('visibilitychange', resync);
    };
  }, []);

  // Browser / home-screen web app: check every tick while open.
  useEffect(() => {
    if (isNative() || !state.onboarded || busy.current) return;
    const slots = dueNow(state, now);
    if (!slots.length) return;
    busy.current = true;
    (async () => {
      const keys: string[] = [];
      for (const slot of slots) {
        const fresh = nowMinutes(now) - minutesOf(slot.time) <= 15;
        if (document.visibilityState === 'visible') {
          // She's looking at the app: a gentle in-app note instead of a system alert.
          if (fresh) showToast(reminderText(slot.activities, state).body);
        } else if (fresh) {
          await showWebReminder(slot, state);
        }
        // Older reminders are not sent late; the dashboard banner shows them instead.
        keys.push(...slot.activities.map((a) => notifiedKey(slot.date, a)));
      }
      update((s) => markNotified(s, keys));
      busy.current = false;
    })();
  }, [now, state, update, showToast]);
}
