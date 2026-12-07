import { isValidKey, todayKey, addDays } from './dates';
import { DEFAULT_REMINDERS, DEFAULT_TIPS } from './content';
import { allIds, DEFAULT_CONFIG } from './routines';
import { COLOR_NAMES, ICON_NAMES, TONE_IDS, type AppState, type CustomRoutine, type Frequency, type FrequencyChapter, type Tip } from './types';

const KEY = 'ritual:v1';

export function defaultState(): AppState {
  return {
    version: 1,
    onboarded: false,
    profile: { name: 'Friend', weekStartsOn: 0 },
    schedule: { segments: [] },
    routines: {
      iron: { pauses: [], reminder: { enabled: true, time: DEFAULT_REMINDERS.iron } },
      mask: { pauses: [], reminder: { enabled: true, time: DEFAULT_REMINDERS.mask } },
      vitaminD: { pauses: [], reminder: { enabled: true, time: DEFAULT_REMINDERS.vitaminD } },
      magnesium: { pauses: [], reminder: { enabled: true, time: DEFAULT_REMINDERS.magnesium } },
    },
    customRoutines: [],
    mask: { sessionMinutes: 10 },
    sound: 'chime',
    logs: {},
    checkIns: {},
    tips: DEFAULT_TIPS.map((t) => ({ ...t })),
    notified: {},
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

function cleanFrequency(f: unknown): Frequency | null {
  if (!isObj(f)) return null;
  if (f.type === 'daily') return { type: 'daily' };
  if (f.type === 'interval' && typeof f.every === 'number' && f.every >= 1 && f.every <= 60) return { type: 'interval', every: Math.round(f.every) };
  if (f.type === 'weekdays' && Array.isArray(f.days)) {
    const days = [...new Set(f.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
    return days.length ? { type: 'weekdays', days } : null;
  }
  return null;
}

function cleanCustomRoutine(r: unknown): CustomRoutine | null {
  if (!isObj(r) || typeof r.id !== 'string' || !/^c-[a-z0-9]{1,24}$/.test(r.id)) return null;
  if (typeof r.name !== 'string' || !r.name.trim()) return null;
  const plan = Array.isArray(r.plan)
    ? r.plan.flatMap((c): FrequencyChapter[] => {
        const frequency = isObj(c) && isValidKey(c.from) ? cleanFrequency(c.frequency) : null;
        return frequency && isObj(c) ? [{ from: c.from as string, frequency }] : [];
      })
    : [];
  if (!plan.length) return null;
  return {
    id: r.id,
    name: r.name.trim().slice(0, 30),
    kind: r.kind === 'activity' ? 'activity' : 'supplement',
    icon: (ICON_NAMES as readonly string[]).includes(r.icon as string) ? (r.icon as CustomRoutine['icon']) : 'pill',
    color: (COLOR_NAMES as readonly string[]).includes(r.color as string) ? (r.color as CustomRoutine['color']) : 'sage',
    note: typeof r.note === 'string' && r.note.trim() ? r.note.trim().slice(0, 140) : undefined,
    plan: plan.sort((a, b) => (a.from < b.from ? -1 : 1)),
    end: isValidKey(r.end) ? (r.end as string) : null,
  };
}

/**
 * Turns untrusted JSON (from storage or a backup file) into a valid AppState.
 * Anything malformed is dropped or replaced by a default instead of crashing.
 * Throws only when the input is clearly not a backup of this app.
 */
export function sanitize(raw: unknown): AppState {
  if (!isObj(raw) || raw.version !== 1) throw new Error('This file is not a Ritual backup.');
  const base = defaultState();
  const s: AppState = { ...base };

  s.onboarded = raw.onboarded === true;
  if (isObj(raw.profile)) {
    const p = raw.profile;
    s.profile = {
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 40) : base.profile.name,
      weekStartsOn: p.weekStartsOn === 1 || p.weekStartsOn === 6 ? p.weekStartsOn : 0,
    };
  }
  if (isObj(raw.schedule) && Array.isArray(raw.schedule.segments)) {
    s.schedule = {
      segments: raw.schedule.segments.filter(
        (x): x is AppState['schedule']['segments'][number] =>
          isObj(x) && isValidKey(x.from) && isValidKey(x.anchor) && (x.anchorActivity === 'iron' || x.anchorActivity === 'mask'),
      ),
    };
  }
  // Routines she added herself. Older backups don't have any; that's fine.
  if (Array.isArray(raw.customRoutines)) {
    const seen = new Set<string>();
    s.customRoutines = raw.customRoutines.flatMap((r) => {
      const c = cleanCustomRoutine(r);
      if (!c || seen.has(c.id)) return [];
      seen.add(c.id);
      return [c];
    });
  }
  const ids = allIds(s);
  s.routines = { ...base.routines };
  for (const a of ids) if (!s.routines[a]) s.routines[a] = DEFAULT_CONFIG();
  if (isObj(raw.routines)) {
    for (const a of ids) {
      const r = raw.routines[a];
      if (!isObj(r)) continue;
      const rem = isObj(r.reminder) ? r.reminder : {};
      s.routines[a] = {
        pauses: Array.isArray(r.pauses)
          ? r.pauses.filter((p): p is { from: string; to: string | null } => isObj(p) && isValidKey(p.from) && (p.to === null || isValidKey(p.to)))
          : [],
        reminder: {
          enabled: rem.enabled !== false,
          time: isTime(rem.time) ? rem.time : s.routines[a].reminder.time,
        },
      };
    }
  }
  if (TONE_IDS.includes(raw.sound as AppState['sound'])) s.sound = raw.sound as AppState['sound'];
  if (isObj(raw.mask) && typeof raw.mask.sessionMinutes === 'number') {
    s.mask = { sessionMinutes: Math.min(60, Math.max(1, Math.round(raw.mask.sessionMinutes))) };
  }
  if (isObj(raw.logs)) {
    s.logs = {};
    for (const [date, day] of Object.entries(raw.logs)) {
      if (!isValidKey(date) || !isObj(day)) continue;
      const clean: AppState['logs'][string] = {};
      for (const a of ids) {
        const e = day[a];
        if (isObj(e) && (e.status === 'done' || e.status === 'missed')) {
          clean[a] = { status: e.status, at: typeof e.at === 'string' ? e.at : new Date().toISOString() };
        }
      }
      if (Object.keys(clean).length) s.logs[date] = clean;
    }
  }
  if (isObj(raw.checkIns)) {
    s.checkIns = {};
    const score = (v: unknown) => (typeof v === 'number' && v >= 1 && v <= 5 ? Math.round(v) : undefined);
    for (const [date, c] of Object.entries(raw.checkIns)) {
      if (!isValidKey(date) || !isObj(c)) continue;
      s.checkIns[date] = {
        feeling: score(c.feeling), energy: score(c.energy), mood: score(c.mood), sleep: score(c.sleep),
        note: typeof c.note === 'string' ? c.note.slice(0, 500) : undefined,
        updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : new Date().toISOString(),
      };
    }
  }
  if (Array.isArray(raw.tips)) {
    const tips = raw.tips.filter(
      (t): t is Tip => isObj(t) && typeof t.id === 'string' && typeof t.text === 'string' && [...ids, 'general'].includes(t.category as string),
    );
    // Keep her edits, and add any new built-in tips from app updates.
    const tipIds = new Set(tips.map((t) => t.id));
    s.tips = [...tips, ...DEFAULT_TIPS.filter((t) => !tipIds.has(t.id)).map((t) => ({ ...t }))];
  }
  if (isObj(raw.notified)) {
    // Only keep the last two weeks of reminder bookkeeping.
    const cutoff = addDays(todayKey(), -14);
    s.notified = Object.fromEntries(
      Object.entries(raw.notified).filter(([k, v]) => typeof v === 'number' && k.slice(0, 10) >= cutoff),
    ) as Record<string, number>;
  }
  return s;
}

export function load(): AppState {
  try {
    const text = localStorage.getItem(KEY);
    if (!text) return defaultState();
    return sanitize(JSON.parse(text));
  } catch (err) {
    console.error('Could not read saved data; starting fresh.', err);
    // Keep the unreadable copy so nothing is silently lost.
    try {
      const text = localStorage.getItem(KEY);
      if (text) localStorage.setItem(`${KEY}:corrupt:${Date.now()}`, text);
    } catch { /* ignore */ }
    return defaultState();
  }
}

export function save(state: AppState): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    console.error('Saving failed', err);
    return false;
  }
}

/** Ask the browser not to evict our data under storage pressure (best effort). */
export async function requestPersistence(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch { /* not supported */ }
}

export const STORAGE_KEY = KEY;
