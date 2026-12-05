import { eachDay, todayKey, type DateKey } from './dates';
import { allIds, metaOf } from './routines';
import { startDate } from './schedule';
import { statusOf } from './stats';
import { sanitize } from './storage';
import type { AppState } from './types';

/** Full backup: everything needed to restore the app on another phone. */
export function toBackupJson(state: AppState): string {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);
}

/** Human-readable history (opens in Numbers/Excel): one row per scheduled item. */
export function toHistoryCsv(state: AppState, today: DateKey = todayKey()): string {
  const rows = [['Date', 'Routine', 'Status', 'Logged at']];
  const start = startDate(state);
  if (start && start <= today) {
    for (const d of eachDay(start, today)) {
      for (const a of allIds(state)) {
        const s = statusOf(a, d, state, today);
        if (s === 'off') continue;
        const label = { done: 'Completed', missed: 'Missed', unlogged: 'Not logged', pending: 'Pending', upcoming: 'Upcoming' }[s];
        rows.push([d, metaOf(state, a).name, label, state.logs[d]?.[a]?.at ?? '']);
      }
    }
  }
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return rows.map((r) => r.map(esc).join(',')).join('\n');
}

export function parseBackup(text: string): AppState {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('That file isn’t a valid backup (it couldn’t be read as JSON).');
  }
  return sanitize(raw);
}

/**
 * Save a file. On iPhone the share sheet ("Save to Files", AirDrop…) is the
 * friendliest option, so try it first and fall back to a normal download.
 */
export async function saveFile(filename: string, text: string, mime: string): Promise<void> {
  const blob = new Blob([text], { type: mime });
  const file = new File([blob], filename, { type: mime });
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], title: filename });
      return;
    } catch (err) {
      if ((err as Error).name === 'AbortError') return; // she closed the share sheet
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
