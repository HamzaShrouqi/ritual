/**
 * Shows reminders. Two engines, chosen automatically:
 *
 * 1. Native iPhone app (Capacitor): reminders for the next 14 days are handed
 *    to iOS in advance, so they arrive even when the app is closed.
 * 2. Browser / home-screen web app: the app checks every 30 seconds while it is
 *    open and shows a notification when a reminder time passes. Browsers do not
 *    let a closed web page wake itself up on a timer, so reminders the web
 *    version couldn't send appear as a banner the next time the app opens.
 */
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { notificationSound } from './content';
import { reminderText, slotId, upcomingSlots, type ReminderSlot } from './reminders';
import type { AppState } from './types';

export type Permission = 'granted' | 'denied' | 'default' | 'unsupported';

export const isNative = () => Capacitor.isNativePlatform();

export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export async function getPermission(): Promise<Permission> {
  try {
    if (isNative()) {
      const p = await LocalNotifications.checkPermissions();
      return p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'default';
    }
    if (!('Notification' in window)) return 'unsupported';
    return Notification.permission;
  } catch {
    return 'unsupported';
  }
}

/** Fired after the user grants notification permission, so reminders can be scheduled right away. */
export const PERMISSION_EVENT = 'ritual:permission-granted';

export async function requestPermission(): Promise<Permission> {
  try {
    if (isNative()) {
      const p = await LocalNotifications.requestPermissions();
      if (p.display === 'granted') window.dispatchEvent(new Event(PERMISSION_EVENT));
      return p.display === 'granted' ? 'granted' : 'denied';
    }
    if (!('Notification' in window)) return 'unsupported';
    return await Notification.requestPermission();
  } catch {
    return 'unsupported';
  }
}

/** Web engine: show one grouped reminder now. Returns true if shown. */
export async function showWebReminder(slot: ReminderSlot, state: AppState): Promise<boolean> {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  const { title, body } = reminderText(slot.activities, state);
  // The tag makes the system replace, not stack, a repeat of the same reminder.
  const options: NotificationOptions = { body, tag: `ritual-${slot.date}-${slot.time}`, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png' };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, options);
      return true;
    }
    new Notification(title, options);
    return true;
  } catch (err) {
    console.warn('Could not show notification', err);
    return false;
  }
}


let syncing: Promise<void> = Promise.resolve();

/**
 * Native engine: replace all pending reminders with the next 14 days'.
 * Items already logged are left out, so marking something done cancels its reminder.
 * Calls are queued so two quick changes can't interleave.
 */
export function syncNativeReminders(state: AppState): Promise<void> {
  if (!isNative()) return Promise.resolve();
  syncing = syncing.then(async () => {
    try {
      const perm = await LocalNotifications.checkPermissions();
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length) {
        await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
      }
      if (perm.display !== 'granted' || !state.onboarded) return;
      const slots = upcomingSlots(state, new Date(), 14).slice(0, 60); // iOS keeps at most 64
      if (!slots.length) return;
      await LocalNotifications.schedule({
        notifications: slots.map((s) => {
          const { title, body } = reminderText(s.activities, state);
          // iOS plays a sound only when one is named; without it reminders are silent.
          return { id: slotId(s), title, body, sound: notificationSound(state.sound), schedule: { at: s.at, allowWhileIdle: true }, extra: { date: s.date } };
        }),
      });
    } catch (err) {
      console.warn('Could not schedule reminders', err);
    }
  });
  return syncing;
}
