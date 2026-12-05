/**
 * Date helpers built around "date keys" (YYYY-MM-DD in the device's local time).
 *
 * Why keys instead of Date objects? A routine belongs to a calendar day, not to
 * an instant in time. Keys never shift when daylight-saving changes or when the
 * phone travels to another timezone, and day arithmetic is done in UTC so a
 * "day" is always exactly 24 hours.
 */
export type DateKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(now: Date = new Date()): DateKey {
  return toKey(now);
}

export function isValidKey(key: unknown): key is DateKey {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function utcMs(key: DateKey): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Local Date at midnight for a key (for formatting only). */
export function fromKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: DateKey, days: number): DateKey {
  const dt = new Date(utcMs(key) + days * 86_400_000);
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Whole days from `a` to `b` (b - a). */
export function diffDays(a: DateKey, b: DateKey): number {
  return Math.round((utcMs(b) - utcMs(a)) / 86_400_000);
}

export function dayOfWeek(key: DateKey): number {
  return new Date(utcMs(key)).getUTCDay();
}

export function startOfWeek(key: DateKey, weekStartsOn: number): DateKey {
  const offset = (dayOfWeek(key) - weekStartsOn + 7) % 7;
  return addDays(key, -offset);
}

export function monthKey(key: DateKey): string {
  return key.slice(0, 7);
}

export function startOfMonth(key: DateKey): DateKey {
  return `${key.slice(0, 7)}-01`;
}

export function addMonths(key: DateKey, months: number): DateKey {
  const [y, m] = key.split('-').map(Number);
  const total = y * 12 + (m - 1) + months;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}-01`;
}

export function daysInMonth(key: DateKey): number {
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function* eachDay(from: DateKey, to: DateKey): Generator<DateKey> {
  for (let k = from; k <= to; k = addDays(k, 1)) yield k;
}

export const minKey = (a: DateKey, b: DateKey) => (a < b ? a : b);
export const maxKey = (a: DateKey, b: DateKey) => (a > b ? a : b);

// ---- formatting -----------------------------------------------------------

export function formatLong(key: DateKey): string {
  return fromKey(key).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}

export function formatShort(key: DateKey): string {
  return fromKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatWeekday(key: DateKey, style: 'long' | 'short' | 'narrow' = 'short'): string {
  return fromKey(key).toLocaleDateString(undefined, { weekday: style });
}

export function formatMonth(key: DateKey): string {
  return fromKey(key).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(2000, 0, 1, h, m);
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** Minutes since local midnight for a "HH:MM" string. */
export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function nowMinutes(now: Date = new Date()): number {
  return now.getHours() * 60 + now.getMinutes();
}

export function relativeDay(key: DateKey, today: DateKey): string {
  const d = diffDays(today, key);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d === -1) return 'Yesterday';
  return formatWeekday(key, 'long');
}
