/**
 * Pure state changes ("actions"). Each takes the current state and returns a
 * new one, which keeps them easy to test and impossible to half-apply.
 */
import { addDays, type DateKey } from './dates';
import { configOf, customOf, DEFAULT_CONFIG, newRoutineId } from './routines';
import { changeSchedule, customStart, initialSchedule, pause, resume, swapFrom } from './schedule';
import type { ActivityId, AlternatingId, AppState, CheckIn, CustomRoutine, Frequency, LogStatus, ReminderConfig, Tip, ToneId } from './types';

export const setSound = (state: AppState, sound: ToneId): AppState => ({ ...state, sound });

/** Record (or clear, with `null`) what happened to one activity on one day. */
export function setLog(state: AppState, date: DateKey, activity: ActivityId, status: LogStatus | null, now = new Date()): AppState {
  const day = { ...(state.logs[date] ?? {}) };
  if (status === null) delete day[activity];
  else day[activity] = { status, at: now.toISOString() };
  const logs = { ...state.logs };
  if (Object.keys(day).length) logs[date] = day;
  else delete logs[date];
  return { ...state, logs };
}

export function finishOnboarding(state: AppState, name: string, start: DateKey, first: AlternatingId): AppState {
  return {
    ...state,
    onboarded: true,
    profile: { ...state.profile, name: name.trim() || state.profile.name },
    schedule: { segments: initialSchedule(start, first) },
  };
}

export function rescheduleAlternation(
  state: AppState,
  anchor: DateKey,
  anchorActivity: AlternatingId,
  mode: 'forward' | 'all',
  today: DateKey,
): AppState {
  return { ...state, schedule: { segments: changeSchedule(state.schedule.segments, anchor, anchorActivity, mode, today) } };
}

export function swapToday(state: AppState, today: DateKey): AppState {
  return { ...state, schedule: { segments: swapFrom(state.schedule.segments, today) } };
}

export function setPaused(state: AppState, activity: ActivityId, paused: boolean, today: DateKey): AppState {
  const r = configOf(state, activity);
  const pauses = paused ? pause(r.pauses, today) : resume(r.pauses, today);
  return { ...state, routines: { ...state.routines, [activity]: { ...r, pauses } } };
}

export function setReminder(state: AppState, activity: ActivityId, patch: Partial<ReminderConfig>): AppState {
  const r = configOf(state, activity);
  // Changing the time should allow today's reminder to fire again at the new time.
  const notified = patch.time && patch.time !== r.reminder.time
    ? Object.fromEntries(Object.entries(state.notified).filter(([k]) => !k.endsWith(`:${activity}`)))
    : state.notified;
  return { ...state, notified, routines: { ...state.routines, [activity]: { ...r, reminder: { ...r.reminder, ...patch } } } };
}

export function saveCheckIn(state: AppState, date: DateKey, data: Omit<CheckIn, 'updatedAt'>, now = new Date()): AppState {
  const empty = !data.feeling && !data.energy && !data.mood && !data.sleep && !data.note?.trim();
  const checkIns = { ...state.checkIns };
  if (empty) delete checkIns[date];
  else checkIns[date] = { ...data, note: data.note?.trim() || undefined, updatedAt: now.toISOString() };
  return { ...state, checkIns };
}

export function updateTip(state: AppState, id: string, patch: Partial<Tip>): AppState {
  return { ...state, tips: state.tips.map((t) => (t.id === id ? { ...t, ...patch } : t)) };
}

export function addTip(state: AppState, category: Tip['category'], text: string): AppState {
  const tip: Tip = { id: `custom-${Date.now().toString(36)}`, category, text: text.trim(), custom: true };
  return { ...state, tips: [tip, ...state.tips] };
}

export function deleteTip(state: AppState, id: string): AppState {
  return { ...state, tips: state.tips.filter((t) => t.id !== id) };
}

export function markNotified(state: AppState, keys: string[], now = Date.now()): AppState {
  const notified = { ...state.notified };
  for (const k of keys) notified[k] = now;
  return { ...state, notified };
}

// ---- routines she adds herself ----------------------------------------------

export interface RoutineDraft {
  name: string;
  kind: CustomRoutine['kind'];
  icon: CustomRoutine['icon'];
  color: CustomRoutine['color'];
  note?: string;
  frequency: Frequency;
  /** First day (new routines, or ones that haven't started yet). */
  start: DateKey;
  reminder: ReminderConfig;
}

const sameFrequency = (a: Frequency, b: Frequency) => JSON.stringify(a) === JSON.stringify(b);

export function addRoutine(state: AppState, draft: RoutineDraft, id = newRoutineId()): AppState {
  const routine: CustomRoutine = {
    id,
    name: draft.name.trim().slice(0, 30),
    kind: draft.kind,
    icon: draft.icon,
    color: draft.color,
    note: draft.note?.trim() || undefined,
    plan: [{ from: draft.start, frequency: draft.frequency }],
    end: null,
  };
  return {
    ...state,
    customRoutines: [...state.customRoutines, routine],
    routines: { ...state.routines, [id]: { ...DEFAULT_CONFIG(), reminder: { ...draft.reminder } } },
  };
}

/**
 * Edit a routine. If its frequency changes after it has started, the new
 * frequency applies from today and earlier days keep the old one, so history
 * stays accurate — the same idea as the alternation chapters.
 */
export function updateRoutine(state: AppState, id: ActivityId, draft: RoutineDraft, today: DateKey): AppState {
  const r = customOf(state, id);
  if (!r) return state;
  const started = customStart(r) <= today;
  let plan = r.plan;
  if (!started) plan = [{ from: draft.start, frequency: draft.frequency }];
  else {
    const current = [...plan].filter((c) => c.from <= today).pop();
    if (!current || !sameFrequency(current.frequency, draft.frequency)) {
      plan = [...plan.filter((c) => c.from < today), { from: today, frequency: draft.frequency }];
    }
  }
  const updated: CustomRoutine = {
    ...r,
    name: draft.name.trim().slice(0, 30) || r.name,
    kind: draft.kind,
    icon: draft.icon,
    color: draft.color,
    note: draft.note?.trim() || undefined,
    plan,
  };
  const next = { ...state, customRoutines: state.customRoutines.map((c) => (c.id === id ? updated : c)) };
  return setReminder(next, id, draft.reminder);
}

/** Stop tracking from today on. History is kept, and it can be restored later. */
export function stopRoutine(state: AppState, id: ActivityId, today: DateKey): AppState {
  const r = customOf(state, id);
  if (!r) return state;
  // If she already logged it today, keep today; otherwise yesterday was the last day.
  const end = state.logs[today]?.[id] ? today : addDays(today, -1);
  return { ...state, customRoutines: state.customRoutines.map((c) => (c.id === id ? { ...c, end: end < customStart(c) ? addDays(customStart(c), -1) : end } : c)) };
}

/** Start tracking a stopped routine again from today, with its last frequency. */
export function restoreRoutine(state: AppState, id: ActivityId, today: DateKey): AppState {
  const r = customOf(state, id);
  if (!r || r.end === null) return state;
  const last = r.plan[r.plan.length - 1].frequency;
  const plan = [...r.plan.filter((c) => c.from < today), { from: today, frequency: last }];
  // The days between stopping and restoring are covered by a pause, so they never count as missed.
  const gapFrom = addDays(r.end, 1);
  const cfg = configOf(state, id);
  const pauses = gapFrom <= addDays(today, -1) ? [...cfg.pauses, { from: gapFrom, to: addDays(today, -1) }] : cfg.pauses;
  return {
    ...state,
    customRoutines: state.customRoutines.map((c) => (c.id === id ? { ...c, plan, end: null } : c)),
    routines: { ...state.routines, [id]: { ...cfg, pauses } },
  };
}

/** Remove a routine and everything recorded for it. */
export function deleteRoutine(state: AppState, id: ActivityId): AppState {
  const logs: AppState['logs'] = {};
  for (const [date, day] of Object.entries(state.logs)) {
    const rest = { ...day };
    delete rest[id];
    if (Object.keys(rest).length) logs[date] = rest;
  }
  const routines = { ...state.routines };
  delete routines[id];
  return {
    ...state,
    logs,
    routines,
    customRoutines: state.customRoutines.filter((c) => c.id !== id),
    tips: state.tips.filter((t) => t.category !== id),
    notified: Object.fromEntries(Object.entries(state.notified).filter(([k]) => !k.endsWith(`:${id}`))),
  };
}
