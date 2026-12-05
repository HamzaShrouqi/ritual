import { addDays, dayOfWeek, diffDays, type DateKey } from './dates';
import { allIds, configOf, customOf } from './routines';
import { isDaily, type ActivityId, type AlternatingId, type AlternationSegment, type AppState, type CustomRoutine, type FrequencyChapter, type PauseRange, type ScheduleState } from './types';

export const other = (a: AlternatingId): AlternatingId => (a === 'iron' ? 'mask' : 'iron');

/** The chapter of the schedule in force on `date`, or null before the routine started. */
export function segmentFor(date: DateKey, segments: AlternationSegment[]): AlternationSegment | null {
  let found: AlternationSegment | null = null;
  for (const s of segments) {
    if (s.from <= date && (!found || s.from >= found.from)) found = s;
  }
  return found;
}

/** Which alternating routine (iron or mask) belongs to `date`, ignoring pauses. */
export function alternatingFor(date: DateKey, segments: AlternationSegment[]): AlternatingId | null {
  const seg = segmentFor(date, segments);
  if (!seg) return null;
  const distance = diffDays(seg.anchor, date);
  return Math.abs(distance) % 2 === 0 ? seg.anchorActivity : other(seg.anchorActivity);
}

/** First day of the iron/mask alternation. */
export function alternationStart(state: Pick<AppState, 'schedule'>): DateKey | null {
  const segs = state.schedule.segments;
  if (!segs.length) return null;
  return segs.reduce((min, s) => (s.from < min ? s.from : min), segs[0].from);
}

/** First day anything at all was scheduled (used as the start of history and stats). */
export function startDate(state: Pick<ScheduleState, 'schedule' | 'customRoutines'>): DateKey | null {
  const starts = [alternationStart(state), ...state.customRoutines.filter((r) => r.plan.length).map(customStart)].filter((d): d is DateKey => !!d);
  return starts.length ? starts.reduce((a, b) => (b < a ? b : a)) : null;
}

export function isPaused(date: DateKey, pauses: PauseRange[]): boolean {
  return pauses.some((p) => p.from <= date && (p.to === null || date <= p.to));
}

export function isPausedNow(activity: ActivityId, state: AppState, today: DateKey): boolean {
  return isPaused(today, configOf(state, activity).pauses);
}

/** Does a custom routine's own plan put it on `date`? (before pauses) */
export function customInCycle(r: CustomRoutine, date: DateKey): boolean {
  if (r.end !== null && date > r.end) return false;
  let ch: FrequencyChapter | null = null;
  for (const c of r.plan) if (c.from <= date && (!ch || c.from >= ch.from)) ch = c;
  if (!ch) return false; // before it started
  const f = ch.frequency;
  if (f.type === 'daily') return true;
  if (f.type === 'interval') return diffDays(ch.from, date) % Math.max(1, f.every) === 0;
  return f.days.includes(dayOfWeek(date));
}

/** First day a custom routine was scheduled from. */
export const customStart = (r: CustomRoutine): DateKey => r.plan.reduce((m, c) => (c.from < m ? c.from : m), r.plan[0].from);

/**
 * Whether `activity` is planned for `date` by the cycle itself (before pauses).
 * Magnesium and vitamin D are every day; iron and mask follow the alternation.
 */
export function inCycle(activity: ActivityId, date: DateKey, state: Pick<ScheduleState, 'schedule' | 'customRoutines'>): boolean {
  const custom = customOf(state, activity);
  if (custom) return customInCycle(custom, date);
  const alt = alternatingFor(date, state.schedule.segments);
  if (alt === null) return false;
  return isDaily(activity) ? true : alt === activity;
}

export function isScheduled(activity: ActivityId, date: DateKey, state: ScheduleState): boolean {
  return inCycle(activity, date, state) && !isPaused(date, configOf(state, activity).pauses);
}

export function scheduledOn(date: DateKey, state: ScheduleState): ActivityId[] {
  return allIds(state).filter((a) => isScheduled(a, date, state));
}

/** Next date strictly after `after` (within a year) when the activity is scheduled. */
export function nextScheduled(activity: ActivityId, after: DateKey, state: ScheduleState): DateKey | null {
  for (let i = 1; i <= 366; i++) {
    const d = addDays(after, i);
    if (isScheduled(activity, d, state)) return d;
  }
  return null;
}

// ---- schedule changes -------------------------------------------------------

/** First chapter of a brand-new schedule. */
export function initialSchedule(start: DateKey, first: AlternatingId): AlternationSegment[] {
  return [{ from: start, anchor: start, anchorActivity: first }];
}

/**
 * Change the alternation.
 * - `forward`: past days keep the schedule they had; the new pattern applies
 *   from `effectiveFrom` (normally today).
 * - `all`: restart everything as if the routine began on `anchor`.
 */
export function changeSchedule(
  segments: AlternationSegment[],
  anchor: DateKey,
  anchorActivity: AlternatingId,
  mode: 'forward' | 'all',
  effectiveFrom: DateKey,
): AlternationSegment[] {
  if (mode === 'all' || segments.length === 0) return initialSchedule(anchor, anchorActivity);
  const start = segments.reduce((m, s) => (s.from < m ? s.from : m), segments[0].from);
  // If the routine hasn't started yet, a "forward" change is a fresh start.
  if (effectiveFrom <= start) return initialSchedule(anchor, anchorActivity);
  const kept = segments.filter((s) => s.from < effectiveFrom);
  return [...kept, { from: effectiveFrom, anchor, anchorActivity }];
}

/** Swap iron and mask from `date` onward (e.g. "today should be a mask day"). */
export function swapFrom(segments: AlternationSegment[], date: DateKey): AlternationSegment[] {
  const current = alternatingFor(date, segments);
  if (!current) return segments;
  return changeSchedule(segments, date, other(current), 'forward', date);
}

// ---- pauses -------------------------------------------------------------------

export function pause(pauses: PauseRange[], today: DateKey): PauseRange[] {
  if (isPaused(today, pauses)) return pauses;
  return [...pauses, { from: today, to: null }];
}

export function resume(pauses: PauseRange[], today: DateKey): PauseRange[] {
  return pauses
    .map((p) => {
      if (p.to !== null && p.to < today) return p;
      if (p.from >= today) return null; // paused only from today on: just undo it
      return { from: p.from, to: addDays(today, -1) };
    })
    .filter((p): p is PauseRange => p !== null);
}
