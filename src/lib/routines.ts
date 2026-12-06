/**
 * One place that answers "what is this routine?" for built-in and custom
 * routines alike: its name, wording, colour, icon and settings.
 */
import { COLOR_TONES, META, type ActivityMeta, type Tone } from './content';
import { addDays, formatWeekday, type DateKey } from './dates';
import { BUILT_INS, isBuiltIn, type ActivityId, type AppState, type ColorName, type CustomRoutine, type Frequency, type IconName, type RoutineConfig, type ScheduleState } from './types';

const BUILT_IN_LOOK: Record<string, { color: ColorName; icon: IconName }> = {
  iron: { color: 'sage', icon: 'pill' },
  mask: { color: 'rose', icon: 'sparkles' },
  vitaminD: { color: 'honey', icon: 'sun' },
  magnesium: { color: 'lavender', icon: 'moon' },
};

export const customOf = (state: Pick<AppState, 'customRoutines'>, id: ActivityId): CustomRoutine | undefined =>
  state.customRoutines.find((r) => r.id === id);

/** Every routine that has ever existed, in display order (built-ins first). Used for history and stats. */
export function allIds(state: Pick<AppState, 'customRoutines'>): ActivityId[] {
  return [...BUILT_INS, ...state.customRoutines.map((r) => r.id)];
}

/** Routines still being tracked on `date` (custom ones she stopped are left out). */
export function currentIds(state: Pick<AppState, 'customRoutines'>, date: DateKey): ActivityId[] {
  return [...BUILT_INS, ...state.customRoutines.filter((r) => r.end === null || r.end >= date).map((r) => r.id)];
}

export const DEFAULT_CONFIG = (): RoutineConfig => ({ pauses: [], reminder: { enabled: true, time: '21:00' } });

/** Settings for a routine; never undefined, so a half-restored backup can't crash the app. */
export function configOf(state: Pick<ScheduleState, 'routines'>, id: ActivityId): RoutineConfig {
  return state.routines[id] ?? DEFAULT_CONFIG();
}

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const SUNDAY = '2026-01-04';

export function describeFrequency(f: Frequency): string {
  if (f.type === 'daily') return 'Every day';
  if (f.type === 'interval') return f.every === 2 ? 'Every other day' : `Every ${f.every} days`;
  const days = WEEK_ORDER.filter((d) => f.days.includes(d));
  if (days.length === 7) return 'Every day';
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return 'Weekdays';
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends';
  return days.map((d) => formatWeekday(addDays(SUNDAY, d), 'short')).join(', ');
}

export function currentFrequency(r: CustomRoutine): Frequency {
  return r.plan.reduce((a, b) => (b.from >= a.from ? b : a)).frequency;
}

export function metaOf(state: Pick<AppState, 'customRoutines'>, id: ActivityId): ActivityMeta {
  if (isBuiltIn(id)) return META[id];
  const r = customOf(state, id);
  const supplement = r?.kind !== 'activity';
  const name = r?.name ?? 'Routine';
  return {
    id,
    name,
    short: name.length > 8 ? `${name.slice(0, 7)}…` : name,
    verb: supplement ? 'Mark as taken' : 'Mark as done',
    doneLabel: supplement ? 'Taken' : 'Done',
    noun: supplement ? 'dose' : 'session',
    cadence: r ? describeFrequency(currentFrequency(r)) : '',
  };
}

export function lookOf(state: Pick<AppState, 'customRoutines'>, id: ActivityId): { color: ColorName; icon: IconName } {
  if (BUILT_IN_LOOK[id]) return BUILT_IN_LOOK[id];
  const r = customOf(state, id);
  return { color: r?.color ?? 'sage', icon: r?.icon ?? 'pill' };
}

export const toneOf = (state: Pick<AppState, 'customRoutines'>, id: ActivityId): Tone => COLOR_TONES[lookOf(state, id).color];

/** How a routine's name reads mid-sentence: "your iron, vitamin D and B12". */
export function sentenceName(state: Pick<AppState, 'customRoutines'>, id: ActivityId): string {
  if (isBuiltIn(id)) return id === 'vitaminD' ? 'vitamin D' : id === 'mask' ? 'red light mask' : META[id].name.toLowerCase();
  // Mid-sentence, an ordinary first word reads lower case ("vitamin B12", "omega-3"),
  // but names with other capitals are kept as typed ("CoQ10", "DHEA").
  const name = metaOf(state, id).name;
  return name.replace(/^[A-Z](?=[a-z][a-z0-9-]*(\s|$))/, (c) => c.toLowerCase());
}

export function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export const newRoutineId = () => `c-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
