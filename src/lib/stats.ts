import { addDays, addMonths, daysInMonth, eachDay, formatShort, fromKey, maxKey, minKey, startOfWeek, type DateKey } from './dates';
import { isScheduled, startDate } from './schedule';
import { allIds } from './routines';
import type { ActivityId, AppState } from './types';

/**
 * done      – logged as completed
 * missed    – she explicitly marked it as missed
 * unlogged  – a past scheduled day nobody logged (counts as "not completed")
 * pending   – scheduled today, not logged yet (never counted against her)
 * upcoming  – scheduled in the future
 * off       – not scheduled (rest day, paused, or before the start date)
 */
export type Status = 'done' | 'missed' | 'unlogged' | 'pending' | 'upcoming' | 'off';

export function statusOf(activity: ActivityId, date: DateKey, state: AppState, today: DateKey): Status {
  const log = state.logs[date]?.[activity];
  const scheduled = isScheduled(activity, date, state);
  if (log?.status === 'done') return 'done';
  if (!scheduled) return 'off';
  if (log?.status === 'missed') return 'missed';
  if (date > today) return 'upcoming';
  if (date === today) return 'pending';
  return 'unlogged';
}

export interface Tally {
  /** Scheduled items that are "due" (past days + anything already logged today). */
  due: number;
  done: number;
  missed: number; // explicit + unlogged
  markedMissed: number;
  unlogged: number;
  rate: number | null; // done / due, null when nothing was due
}

const emptyTally = (): Tally => ({ due: 0, done: 0, missed: 0, markedMissed: 0, unlogged: 0, rate: null });

/** Adherence over a date range: only scheduled items count, so rest days never hurt the score. */
export function tally(from: DateKey, to: DateKey, state: AppState, today: DateKey, activities: ActivityId[] = allIds(state)): Tally {
  const t = emptyTally();
  const start = startDate(state);
  if (!start) return t;
  const lo = maxKey(from, start);
  const hi = minKey(to, today);
  if (lo > hi) return t;
  for (const d of eachDay(lo, hi)) {
    for (const a of activities) {
      if (!isScheduled(a, d, state)) continue;
      const s = statusOf(a, d, state, today);
      if (s === 'pending') continue;
      t.due++;
      if (s === 'done') t.done++;
      else if (s === 'missed') { t.missed++; t.markedMissed++; }
      else if (s === 'unlogged') { t.missed++; t.unlogged++; }
    }
  }
  t.rate = t.due ? t.done / t.due : null;
  return t;
}

/** Every completion she has logged, whatever the schedule said. */
export function totalCompleted(state: AppState): Record<ActivityId, number> {
  const ids = allIds(state);
  const out: Record<ActivityId, number> = Object.fromEntries(ids.map((a) => [a, 0]));
  for (const day of Object.values(state.logs)) {
    for (const a of ids) if (day[a]?.status === 'done') out[a]++;
  }
  return out;
}

/** Consecutive scheduled occurrences completed, counting back from today. */
export function activityStreak(activity: ActivityId, state: AppState, today: DateKey): number {
  const start = startDate(state);
  if (!start) return 0;
  let n = 0;
  for (let d = today; d >= start; d = addDays(d, -1)) {
    const s = statusOf(activity, d, state, today);
    if (s === 'off' || s === 'pending') continue;
    if (s === 'done') n++;
    else break;
  }
  return n;
}

function dayComplete(d: DateKey, state: AppState, today: DateKey): boolean | null {
  const scheduled = allIds(state).filter((a) => isScheduled(a, d, state));
  if (!scheduled.length) return null; // nothing planned: neutral
  const statuses = scheduled.map((a) => statusOf(a, d, state, today));
  if (d === today && statuses.some((s) => s === 'pending')) return null; // today still in progress
  return statuses.every((s) => s === 'done');
}

/** Consecutive days where everything scheduled was done. Today counts once it's complete. */
export function dayStreak(state: AppState, today: DateKey): number {
  const start = startDate(state);
  if (!start) return 0;
  let n = 0;
  for (let d = today; d >= start; d = addDays(d, -1)) {
    const c = dayComplete(d, state, today);
    if (c === null) continue;
    if (c) n++;
    else break;
  }
  return n;
}

export function bestDayStreak(state: AppState, today: DateKey): number {
  const start = startDate(state);
  if (!start || start > today) return 0;
  let best = 0;
  let run = 0;
  for (const d of eachDay(start, today)) {
    const c = dayComplete(d, state, today);
    if (c === null) continue;
    run = c ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export interface SeriesPoint {
  label: string;
  from: DateKey;
  to: DateKey;
  rate: number | null; // 0–100
  /** Completion % per routine id (null when nothing was due). */
  per: Record<ActivityId, number | null>;
  /** Items not completed (marked missed or never logged) in the period. */
  missed: number;
}

function point(label: string, from: DateKey, to: DateKey, state: AppState, today: DateKey): SeriesPoint {
  const pct = (t: Tally) => (t.rate === null ? null : Math.round(t.rate * 100));
  const ids = allIds(state);
  const tallies = ids.map((a) => [a, tally(from, to, state, today, [a])] as const);
  return {
    label, from, to,
    rate: pct(tally(from, to, state, today)),
    per: Object.fromEntries(tallies.map(([a, t]) => [a, pct(t)])),
    missed: tallies.reduce((n, [, t]) => n + t.missed, 0),
  };
}

export function weeklySeries(state: AppState, today: DateKey, weeks = 8): SeriesPoint[] {
  const thisWeek = startOfWeek(today, state.profile.weekStartsOn);
  const out: SeriesPoint[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const from = addDays(thisWeek, -7 * i);
    out.push(point(formatShort(from), from, addDays(from, 6), state, today));
  }
  return out;
}

export function monthlySeries(state: AppState, today: DateKey, months = 6): SeriesPoint[] {
  const out: SeriesPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const from = addMonths(today, -i);
    const to = addDays(from, daysInMonth(from) - 1);
    const label = fromKey(from).toLocaleDateString(undefined, { month: 'short' });
    out.push(point(label, from, to, state, today));
  }
  return out;
}

/** Encouraging weekly score over the last 7 days (today included once logged). */
export function consistency(state: AppState, today: DateKey) {
  const t = tally(addDays(today, -6), today, state, today);
  const score = t.rate === null ? null : Math.round(t.rate * 100);
  let message: string;
  if (score === null) message = 'Your week is just beginning — every small step counts.';
  else if (score >= 90) message = 'Beautifully consistent. Your routine is part of your rhythm now.';
  else if (score >= 70) message = 'A lovely rhythm this week. Keep being gentle with yourself.';
  else if (score >= 40) message = 'You’re showing up, and that matters. Tomorrow is a fresh page.';
  else message = 'Busy weeks happen. Pick one small ritual today — that’s enough.';
  return { score, message, tally: t };
}
