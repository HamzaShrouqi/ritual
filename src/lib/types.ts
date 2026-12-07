import type { DateKey } from './dates';

/**
 * A routine's id. The four built-in routines use fixed ids; routines she adds
 * herself get generated ids like "c-lq3x9a".
 */
export type ActivityId = string;
export type BuiltInId = 'iron' | 'mask' | 'vitaminD' | 'magnesium';
export type AlternatingId = 'iron' | 'mask';
/** Display order of the built-in routines: the alternating pair, then the daily ones. */
export const BUILT_INS: BuiltInId[] = ['iron', 'mask', 'vitaminD', 'magnesium'];
export const isBuiltIn = (a: ActivityId): a is BuiltInId => (BUILT_INS as string[]).includes(a);
/** Built-in routines that happen every day (iron and mask alternate). */
export const DAILY: ActivityId[] = ['vitaminD', 'magnesium'];
export const isDaily = (a: ActivityId) => DAILY.includes(a);

/**
 * One "chapter" of the alternating schedule. From `from` onward, the day
 * `anchor` is an `anchorActivity` day and the pattern alternates from there.
 * Keeping a list of chapters means changing the schedule later never rewrites
 * what was scheduled on past days.
 */
export interface AlternationSegment {
  from: DateKey;
  anchor: DateKey;
  anchorActivity: AlternatingId;
}

/** Inclusive date range during which a routine is paused. `to: null` = still paused. */
export interface PauseRange {
  from: DateKey;
  to: DateKey | null;
}

export interface ReminderConfig {
  enabled: boolean;
  time: string; // "HH:MM" local time
}

export interface RoutineConfig {
  pauses: PauseRange[];
  reminder: ReminderConfig;
}

// ---- routines she adds herself ----------------------------------------------

/** How often a custom routine happens. */
export type Frequency =
  | { type: 'daily' }
  | { type: 'interval'; every: number } // every N days, counted from the chapter's start
  | { type: 'weekdays'; days: number[] }; // 0 = Sunday … 6 = Saturday

/** Like the alternation chapters: from `from` onward, this frequency applies. */
export interface FrequencyChapter {
  from: DateKey;
  frequency: Frequency;
}

export const ICON_NAMES = ['pill', 'tablets', 'droplet', 'leaf', 'heart', 'sun', 'moon', 'sparkles', 'flower', 'dumbbell', 'glass', 'apple'] as const;
export type IconName = (typeof ICON_NAMES)[number];
export const COLOR_NAMES = ['sage', 'rose', 'lavender', 'honey', 'sky', 'clay'] as const;
export type ColorName = (typeof COLOR_NAMES)[number];

export interface CustomRoutine {
  id: ActivityId;
  name: string;
  /** Supplements are "taken" (doses); other activities are "done" (sessions). */
  kind: 'supplement' | 'activity';
  icon: IconName;
  color: ColorName;
  note?: string;
  plan: FrequencyChapter[];
  /** Last day it was tracked (inclusive). Set when she stops tracking; history is kept. */
  end: DateKey | null;
}

// ---- logs, check-ins, tips ----------------------------------------------------

export type LogStatus = 'done' | 'missed';

export interface LogEntry {
  status: LogStatus;
  at: string; // ISO timestamp when it was recorded
}

export type DayLog = Partial<Record<ActivityId, LogEntry>>;

export interface CheckIn {
  feeling?: number; // 1–5
  energy?: number;
  mood?: number;
  sleep?: number;
  note?: string;
  updatedAt: string;
}

/** A routine id, or "general". */
export type TipCategory = string;

export interface Tip {
  id: string;
  category: TipCategory;
  text: string;
  custom?: boolean;
  hidden?: boolean;
  read?: boolean;
  featured?: boolean;
}

export const TONE_IDS = ['chime', 'bell', 'harp', 'glass', 'marimba', 'none'] as const;
export type ToneId = (typeof TONE_IDS)[number];

export interface AppState {
  version: 1;
  onboarded: boolean;
  profile: { name: string; weekStartsOn: 0 | 1 | 6 };
  schedule: { segments: AlternationSegment[] };
  /** Reminder and pause settings for every routine, built-in and custom, by id. */
  routines: Record<ActivityId, RoutineConfig>;
  customRoutines: CustomRoutine[];
  mask: { sessionMinutes: number };
  /** The sound reminders play on the iPhone. */
  sound: ToneId;
  logs: Record<DateKey, DayLog>;
  checkIns: Record<DateKey, CheckIn>;
  tips: Tip[];
  /** Reminder keys ("YYYY-MM-DD:activity") already shown, to avoid duplicates. */
  notified: Record<string, number>;
}

/** The parts of the state that decide what is scheduled when. */
export type ScheduleState = Pick<AppState, 'schedule' | 'routines' | 'customRoutines'>;
