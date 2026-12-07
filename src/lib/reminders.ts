/**
 * Reminder planning. Pure functions only — the code that actually shows
 * notifications lives in notify.ts.
 *
 * Reminders that share a time are grouped into one notification, so at 9 PM on
 * an iron day she gets one message ("Iron and Vitamin D") rather than two.
 */
import { addDays, diffDays, formatTime, fromKey, minutesOf, nowMinutes, todayKey, type DateKey } from './dates';
import { allIds, configOf, customOf, joinList, metaOf } from './routines';
import { isScheduled } from './schedule';
import type { ActivityId, AppState } from './types';

export interface ReminderSlot {
  date: DateKey;
  time: string; // "HH:MM"
  activities: ActivityId[];
}

export const notifiedKey = (date: DateKey, activity: ActivityId) => `${date}:${activity}`;

/** Reminder slots for one day: enabled, scheduled activities grouped by time. */
export function slotsFor(date: DateKey, state: AppState): ReminderSlot[] {
  const byTime = new Map<string, ActivityId[]>();
  for (const a of allIds(state)) {
    const r = configOf(state, a).reminder;
    if (!r.enabled || !isScheduled(a, date, state)) continue;
    byTime.set(r.time, [...(byTime.get(r.time) ?? []), a]);
  }
  return [...byTime.entries()]
    .sort(([x], [y]) => minutesOf(x) - minutesOf(y))
    .map(([time, activities]) => ({ date, time, activities }));
}

export function joinNames(activities: ActivityId[], state: Pick<AppState, 'customRoutines'>): string {
  return joinList(activities.map((a) => metaOf(state, a).name));
}

/** A short extra line for a routine, shown next to it in a reminder (or null). */
function hintFor(a: ActivityId, state: AppState): string | null {
  if (a === 'iron') return 'keep it 1–2 hours away from coffee or tea';
  if (a === 'mask') return `${state.mask.sessionMinutes}-minute session`;
  return customOf(state, a)?.note?.replace(/\.$/, '') || null;
}

/**
 * Notification text that says exactly what is scheduled.
 * One routine: a friendly sentence. Several at the same time: the names in the
 * title, then one line per routine so nothing gets lost in a sentence.
 */
export function reminderText(activities: ActivityId[], state: AppState): { title: string; body: string } {
  const name = state.profile.name;
  if (activities.length === 1) {
    const a = activities[0];
    const builtIn: Record<string, string> = {
      iron: `Time for your iron, ${name}. Keep it 1–2 hours away from coffee or tea.`,
      mask: `It’s your red light mask night — a ${state.mask.sessionMinutes}-minute session.`,
      vitaminD: `Time for your vitamin D, ${name}.`,
      magnesium: `Time for your magnesium before bed, ${name}.`,
    };
    const custom = customOf(state, a);
    const body = builtIn[a] ?? (custom?.note ? `Time for your ${custom.name}, ${name}. ${custom.note}` : `Time for your ${metaOf(state, a).name}, ${name}.`);
    return { title: metaOf(state, a).name, body };
  }
  const lines = activities.map((a) => {
    const hint = hintFor(a, state);
    return `• ${metaOf(state, a).name}${hint ? ` — ${hint}` : ''}`;
  });
  return {
    title: activities.map((a) => metaOf(state, a).name).join(' · '),
    body: [`Time for ${activities.length} things, ${name}:`, ...lines].join('\n'),
  };
}

const unlogged = (state: AppState, date: DateKey, a: ActivityId) => !state.logs[date]?.[a];

/**
 * Reminders that should be shown right now: time has passed today, the
 * activity isn't logged yet, and no notification was shown for it before.
 */
export function dueNow(state: AppState, now = new Date()): ReminderSlot[] {
  const today = todayKey(now);
  const mins = nowMinutes(now);
  return slotsFor(today, state)
    .filter((s) => minutesOf(s.time) <= mins)
    .map((s) => ({ ...s, activities: s.activities.filter((a) => unlogged(state, today, a) && !state.notified[notifiedKey(today, a)]) }))
    .filter((s) => s.activities.length > 0);
}

/** Today's activities whose reminder time has passed but which aren't logged yet (for the in-app banner). */
export function overdueToday(state: AppState, now = new Date()): ActivityId[] {
  const today = todayKey(now);
  const mins = nowMinutes(now);
  return allIds(state).filter(
    (a) => isScheduled(a, today, state) && unlogged(state, today, a) && minutesOf(configOf(state, a).reminder.time) <= mins,
  );
}

/** Future reminder slots for the next `days` days, for scheduling native notifications ahead of time. */
export function upcomingSlots(state: AppState, now = new Date(), days = 14): (ReminderSlot & { at: Date })[] {
  const today = todayKey(now);
  const out: (ReminderSlot & { at: Date })[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    for (const slot of slotsFor(date, state)) {
      const activities = slot.activities.filter((a) => unlogged(state, date, a));
      if (!activities.length) continue;
      const d = fromKey(date);
      const [h, m] = slot.time.split(':').map(Number);
      const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m);
      if (at.getTime() <= now.getTime()) continue;
      out.push({ ...slot, activities, at });
    }
  }
  return out;
}

/** Stable numeric id for a native notification (fits in a 32-bit int). */
export function slotId(slot: ReminderSlot): number {
  return diffDays('2020-01-01', slot.date) * 1440 + minutesOf(slot.time);
}

export const describeTime = formatTime;
