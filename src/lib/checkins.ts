// Turns daily check-ins into something she can look back on: a 30-day line,
// an average, and gentle "patterns" that compare days she did a routine with
// days she didn't. Pure logic, no UI.

import { addDays, eachDay, type DateKey } from './dates';
import { allIds } from './routines';
import { isScheduled } from './schedule';
import { statusOf } from './stats';
import type { ActivityId, AppState } from './types';

export type CheckInField = 'feeling' | 'energy' | 'mood' | 'sleep';

export interface CheckInPoint {
  date: DateKey;
  value: number | null; // 1–5, or null when she didn't answer that day
}

export function checkInSeries(state: AppState, today: DateKey, field: CheckInField, days = 30): CheckInPoint[] {
  return [...eachDay(addDays(today, -(days - 1)), today)].map((date) => ({ date, value: state.checkIns[date]?.[field] ?? null }));
}

export function averageOf(points: CheckInPoint[]): { avg: number | null; count: number } {
  const vals = points.map((p) => p.value).filter((v): v is number => v !== null);
  return { avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null, count: vals.length };
}

export interface Pattern {
  activity: ActivityId;
  /** True when the check-in is compared with the routine of the day before (sleep). */
  dayBefore: boolean;
  withAvg: number;
  withCount: number;
  withoutAvg: number;
  withoutCount: number;
}

/**
 * For each routine, compare her answers on days she did it with days it was
 * scheduled but not done. Sleep is matched with the previous day's routines,
 * because "how did you sleep" is about the night before.
 * Only differences backed by at least `min` days on each side are returned,
 * biggest first. These are patterns, not proof of cause.
 */
export function patterns(state: AppState, today: DateKey, field: CheckInField, days = 60, min = 3, minGap = 0.5): Pattern[] {
  const dayBefore = field === 'sleep';
  const out: Pattern[] = [];
  for (const activity of allIds(state)) {
    const withVals: number[] = [];
    const withoutVals: number[] = [];
    for (const date of eachDay(addDays(today, -(days - 1)), today)) {
      const value = state.checkIns[date]?.[field];
      if (value == null) continue;
      const routineDay = dayBefore ? addDays(date, -1) : date;
      if (!isScheduled(activity, routineDay, state)) continue;
      const status = statusOf(activity, routineDay, state, today);
      if (status === 'done') withVals.push(value);
      else if (status === 'missed' || status === 'unlogged') withoutVals.push(value);
    }
    if (withVals.length < min || withoutVals.length < min) continue;
    const avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
    const p = { activity, dayBefore, withAvg: avg(withVals), withCount: withVals.length, withoutAvg: avg(withoutVals), withoutCount: withoutVals.length };
    if (Math.abs(p.withAvg - p.withoutAvg) >= minGap) out.push(p);
  }
  return out.sort((a, b) => Math.abs(b.withAvg - b.withoutAvg) - Math.abs(a.withAvg - a.withoutAvg));
}
