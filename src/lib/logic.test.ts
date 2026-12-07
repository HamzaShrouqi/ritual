import { describe, expect, it } from 'vitest';
import { addRoutine, addTip, deleteRoutine, finishOnboarding, saveCheckIn, rescheduleAlternation, restoreRoutine, setLog, setPaused, setReminder, stopRoutine, swapToday, updateRoutine, type RoutineDraft } from './actions';
import { averageOf, checkInSeries, patterns } from './checkins';
import { addDays, addMonths, dayOfWeek, diffDays, isValidKey, todayKey } from './dates';
import { dueNow, overdueToday, reminderText, slotsFor, upcomingSlots } from './reminders';
import { alternatingFor, isScheduled, scheduledOn } from './schedule';
import { activityStreak, consistency, statusOf, tally } from './stats';
import { defaultState, sanitize } from './storage';
import { dailySummary } from './summary';
import type { AppState } from './types';

const START = '2026-03-01';
const make = (first: 'iron' | 'mask' = 'iron', start = START): AppState => finishOnboarding(defaultState(), 'Friend', start, first);

describe('alternating schedule', () => {
  it('starting on an iron day matches the table', () => {
    const s = make('iron');
    const rows = Array.from({ length: 6 }, (_, i) => scheduledOn(addDays(START, i), s));
    expect(rows).toEqual([
      ['iron', 'vitaminD', 'magnesium'],
      ['mask', 'vitaminD', 'magnesium'],
      ['iron', 'vitaminD', 'magnesium'],
      ['mask', 'vitaminD', 'magnesium'],
      ['iron', 'vitaminD', 'magnesium'],
      ['mask', 'vitaminD', 'magnesium'],
    ]);
  });

  it('starting on a mask day flips the pattern', () => {
    const s = make('mask');
    expect(alternatingFor(START, s.schedule.segments)).toBe('mask');
    expect(alternatingFor(addDays(START, 1), s.schedule.segments)).toBe('iron');
  });

  it('never schedules anything before the start date', () => {
    const s = make('iron');
    expect(scheduledOn(addDays(START, -1), s)).toEqual([]);
  });

  it('stays correct far in the future, across DST and leap years', () => {
    const s = make('iron', '2027-12-30');
    // 2028 is a leap year; 2028-03-12 is a US DST switch.
    for (const d of ['2028-02-28', '2028-02-29', '2028-03-01', '2028-03-12', '2028-11-05']) {
      const even = diffDays('2027-12-30', d) % 2 === 0;
      expect(alternatingFor(d, s.schedule.segments)).toBe(even ? 'iron' : 'mask');
    }
  });

  it('iron and mask are never on the same day, and one of them is on every day', () => {
    const s = make('iron');
    for (let i = 0; i < 800; i++) {
      const d = addDays(START, i);
      expect(isScheduled('iron', d, s) !== isScheduled('mask', d, s)).toBe(true);
      expect(isScheduled('magnesium', d, s)).toBe(true);
      expect(isScheduled('vitaminD', d, s)).toBe(true);
    }
  });

  it('a missed dose never shifts the alternation', () => {
    let s = make('iron');
    s = setLog(s, START, 'iron', 'missed');
    expect(alternatingFor(addDays(START, 1), s.schedule.segments)).toBe('mask');
    expect(alternatingFor(addDays(START, 2), s.schedule.segments)).toBe('iron');
  });

  it('changing the schedule "from today" keeps past days as they were', () => {
    const today = addDays(START, 10); // an iron day
    let s = make('iron');
    s = rescheduleAlternation(s, today, 'mask', 'forward', today);
    expect(alternatingFor(addDays(START, 8), s.schedule.segments)).toBe('iron'); // past unchanged
    expect(alternatingFor(today, s.schedule.segments)).toBe('mask');
    expect(alternatingFor(addDays(today, 1), s.schedule.segments)).toBe('iron');
  });

  it('swap today flips today and everything after it', () => {
    const today = addDays(START, 4);
    let s = make('iron');
    s = swapToday(s, today);
    expect(alternatingFor(addDays(today, -1), s.schedule.segments)).toBe('mask');
    expect(alternatingFor(today, s.schedule.segments)).toBe('mask');
    expect(alternatingFor(addDays(today, 1), s.schedule.segments)).toBe('iron');
  });

  it('pausing a routine removes it from today on, resuming brings it back', () => {
    const today = addDays(START, 6);
    let s = make('iron');
    s = setPaused(s, 'magnesium', true, today);
    expect(isScheduled('magnesium', today, s)).toBe(false);
    expect(isScheduled('magnesium', addDays(today, -1), s)).toBe(true);
    const later = addDays(today, 3);
    s = setPaused(s, 'magnesium', false, later);
    expect(isScheduled('magnesium', later, s)).toBe(true);
    expect(isScheduled('magnesium', addDays(later, -1), s)).toBe(false);
    // Iron/mask alternation is unaffected by the pause
    expect(alternatingFor(later, s.schedule.segments)).toBe(diffDays(START, later) % 2 === 0 ? 'iron' : 'mask');
  });
});

describe('tracking and stats', () => {
  const today = addDays(START, 3); // mask day
  it('never marks anything done automatically', () => {
    const s = make('iron');
    expect(statusOf('iron', START, s, today)).toBe('unlogged');
    expect(statusOf('mask', today, s, today)).toBe('pending');
    expect(statusOf('iron', addDays(today, 1), s, today)).toBe('upcoming');
  });

  it('separates scheduled vs completed and ignores rest days', () => {
    let s = make('iron');
    s = setLog(s, START, 'iron', 'done');
    s = setLog(s, START, 'magnesium', 'done');
    s = setLog(s, addDays(START, 1), 'mask', 'missed');
    const t = tally(START, today, s, today, ['iron', 'mask']);
    // Days 1–3 are due (today is pending): iron d1, mask d2, iron d3
    expect(t.due).toBe(3);
    expect(t.done).toBe(1);
    expect(t.markedMissed).toBe(1);
    expect(t.unlogged).toBe(1);
  });

  it('streaks skip rest days and stop at a miss', () => {
    let s = make('iron');
    s = setLog(s, START, 'iron', 'done');
    s = setLog(s, addDays(START, 2), 'iron', 'done');
    expect(activityStreak('iron', s, today)).toBe(2);
    s = setLog(s, addDays(START, 2), 'iron', 'missed');
    expect(activityStreak('iron', s, today)).toBe(0);
  });

  it('undo clears a log', () => {
    let s = make('iron');
    s = setLog(s, START, 'iron', 'done');
    s = setLog(s, START, 'iron', null);
    expect(s.logs[START]).toBeUndefined();
  });

  it('consistency score is encouraging and null before anything is due', () => {
    const s = make('iron', today);
    expect(consistency(s, today).score).toBeNull();
  });
});

describe('reminders', () => {
  it('uses the requested default times', () => {
    const s = defaultState();
    expect(s.routines.iron.reminder.time).toBe('21:00');
    expect(s.routines.mask.reminder.time).toBe('21:00');
    expect(s.routines.vitaminD.reminder.time).toBe('21:00');
    expect(s.routines.magnesium.reminder.time).toBe('23:00');
  });

  it('groups same-time reminders and only includes what is scheduled', () => {
    const s = make('iron');
    expect(slotsFor(START, s)).toEqual([
      { date: START, time: '21:00', activities: ['iron', 'vitaminD'] },
      { date: START, time: '23:00', activities: ['magnesium'] },
    ]);
    expect(slotsFor(addDays(START, 1), s)[0].activities).toEqual(['mask', 'vitaminD']);
  });

  it('fires once, after the time, and not for logged items', () => {
    let s = make('iron');
    const before = new Date(2026, 2, 1, 20, 59);
    const after = new Date(2026, 2, 1, 21, 5);
    expect(dueNow(s, before)).toEqual([]);
    expect(dueNow(s, after)[0].activities).toEqual(['iron', 'vitaminD']);
    s = setLog(s, START, 'iron', 'done');
    expect(dueNow(s, after)[0].activities).toEqual(['vitaminD']);
    s = { ...s, notified: { [`${START}:vitaminD`]: 1 } };
    expect(dueNow(s, after)).toEqual([]);
    expect(overdueToday(s, after)).toEqual(['vitaminD']); // still shown in-app
  });

  it('changing a reminder time lets it fire again at the new time', () => {
    let s = make('iron');
    s = { ...s, notified: { [`${START}:magnesium`]: 1 } };
    s = setReminder(s, 'magnesium', { time: '23:30' });
    expect(s.notified[`${START}:magnesium`]).toBeUndefined();
    expect(s.routines.magnesium.reminder.time).toBe('23:30');
  });

  it('disabled reminders are skipped', () => {
    let s = make('iron');
    s = setReminder(s, 'vitaminD', { enabled: false });
    expect(slotsFor(START, s)[0].activities).toEqual(['iron']);
  });

  it('plans native reminders ahead, only in the future', () => {
    const s = make('iron');
    const now = new Date(2026, 2, 1, 22, 0);
    const slots = upcomingSlots(s, now, 2);
    expect(slots.map((x) => `${x.date} ${x.time}`)).toEqual([
      '2026-03-01 23:00', '2026-03-02 21:00', '2026-03-02 23:00',
    ]);
  });
});

describe('dates and storage', () => {
  it('handles month navigation across years', () => {
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-01');
    expect(addMonths('2026-01-31', -1)).toBe('2025-12-01');
  });

  it('validates date keys', () => {
    expect(isValidKey('2026-02-29')).toBe(false);
    expect(isValidKey('2028-02-29')).toBe(true);
  });

  it('survives a save/load round trip (refresh)', () => {
    let s = make('mask');
    s = setLog(s, START, 'mask', 'done');
    const back = sanitize(JSON.parse(JSON.stringify(s)));
    expect(back.schedule).toEqual(s.schedule);
    expect(back.logs).toEqual(s.logs);
    expect(alternatingFor(START, back.schedule.segments)).toBe('mask');
  });

  it('rejects files that are not backups and repairs bad fields', () => {
    expect(() => sanitize({ hello: 1 })).toThrow();
    const s = sanitize({ version: 1, routines: { iron: { reminder: { time: '99:99' } } }, logs: { nope: {} } });
    expect(s.routines.iron.reminder.time).toBe('21:00');
    expect(s.logs).toEqual({});
  });

  it('daily summary matches the day type', () => {
    const s = make('iron');
    expect(dailySummary(s, START)).toContain('keep iron away from coffee');
    expect(dailySummary(s, addDays(START, 1))).toContain('red light therapy night');
  });
});

describe('midnight and date changes', () => {
  it('today rolls over at local midnight and the schedule follows', () => {
    const s = make('iron');
    const before = new Date(2026, 2, 1, 23, 59);
    const after = new Date(2026, 2, 2, 0, 1);
    expect(scheduledOn(todayKey(before), s)[0]).toBe('iron');
    expect(scheduledOn(todayKey(after), s)[0]).toBe('mask');
  });

  it("yesterday's late reminder never fires after midnight; it shows as unlogged instead", () => {
    const s = make('iron');
    const justAfterMidnight = new Date(2026, 2, 2, 0, 30);
    expect(dueNow(s, justAfterMidnight)).toEqual([]);
    expect(statusOf('magnesium', START, s, todayKey(justAfterMidnight))).toBe('unlogged');
  });
});

describe('routines she adds herself', () => {
  const draft = (over: Partial<RoutineDraft> = {}): RoutineDraft => ({
    name: 'Vitamin B12', kind: 'supplement', icon: 'pill', color: 'sky', frequency: { type: 'daily' },
    start: START, reminder: { enabled: true, time: '21:00' }, ...over,
  });
  const withB12 = (over: Partial<RoutineDraft> = {}) => addRoutine(make(), draft(over), 'c-b12');

  it('adds a daily routine that appears every day from its start', () => {
    const s = withB12({ start: addDays(START, 2) });
    expect(isScheduled('c-b12', addDays(START, 1), s)).toBe(false);
    for (let i = 2; i < 40; i++) expect(isScheduled('c-b12', addDays(START, i), s)).toBe(true);
    expect(scheduledOn(addDays(START, 2), s)).toContain('c-b12');
  });

  it('supports every N days counted from the start, and chosen weekdays', () => {
    const every3 = withB12({ frequency: { type: 'interval', every: 3 } });
    const days = Array.from({ length: 10 }, (_, i) => isScheduled('c-b12', addDays(START, i), every3));
    expect(days).toEqual([true, false, false, true, false, false, true, false, false, true]);
    const weekly = withB12({ frequency: { type: 'weekdays', days: [1, 4] } }); // Mon, Thu
    for (let i = 0; i < 28; i++) {
      const d = addDays(START, i);
      expect(isScheduled('c-b12', d, weekly)).toBe([1, 4].includes(dayOfWeek(d)));
    }
  });

  it('allows as many routines as she wants, each independent', () => {
    let s = make();
    for (let i = 0; i < 12; i++) s = addRoutine(s, draft({ name: `Thing ${i}` }), `c-t${i}`);
    expect(s.customRoutines).toHaveLength(12);
    expect(scheduledOn(START, s).length).toBe(4 + 12 - 1); // iron or mask, plus two dailies, plus 12
  });

  it('never changes the iron/mask alternation', () => {
    const before = make();
    const after = withB12({ frequency: { type: 'interval', every: 2 } });
    for (let i = 0; i < 60; i++) {
      const d = addDays(START, i);
      expect(alternatingFor(d, after.schedule.segments)).toBe(alternatingFor(d, before.schedule.segments));
    }
  });

  it('changing the frequency later keeps the past as it was', () => {
    const today = addDays(START, 10);
    const s = withB12({ frequency: { type: 'interval', every: 2 } });
    const past = Array.from({ length: 10 }, (_, i) => isScheduled('c-b12', addDays(START, i), s));
    const changed = updateRoutine(s, 'c-b12', draft({ frequency: { type: 'daily' } }), today);
    expect(Array.from({ length: 10 }, (_, i) => isScheduled('c-b12', addDays(START, i), changed))).toEqual(past);
    for (let i = 10; i < 20; i++) expect(isScheduled('c-b12', addDays(START, i), changed)).toBe(true);
    // Renaming only doesn't add a chapter.
    const renamed = updateRoutine(s, 'c-b12', draft({ name: 'B12', frequency: { type: 'interval', every: 2 } }), today);
    expect(renamed.customRoutines[0].plan).toHaveLength(1);
    expect(renamed.customRoutines[0].name).toBe('B12');
  });

  it('is logged, counted and never marked done automatically', () => {
    const today = addDays(START, 3);
    let s = withB12();
    expect(statusOf('c-b12', today, s, today)).toBe('pending');
    expect(statusOf('c-b12', addDays(START, 1), s, today)).toBe('unlogged');
    s = setLog(s, today, 'c-b12', 'done');
    expect(statusOf('c-b12', today, s, today)).toBe('done');
    const t = tally(START, today, s, today, ['c-b12']);
    expect(t).toMatchObject({ due: 4, done: 1, missed: 3 });
  });

  it('stopping keeps history, hides it from now on, and restore resumes without counting the gap', () => {
    const today = addDays(START, 5);
    let s = setLog(withB12(), addDays(START, 1), 'c-b12', 'done');
    s = stopRoutine(s, 'c-b12', today);
    expect(isScheduled('c-b12', today, s)).toBe(false);
    expect(isScheduled('c-b12', addDays(START, 4), s)).toBe(true);
    expect(s.logs[addDays(START, 1)]['c-b12']?.status).toBe('done');
    const later = addDays(START, 9);
    s = restoreRoutine(s, 'c-b12', later);
    expect(isScheduled('c-b12', later, s)).toBe(true);
    for (let i = 5; i < 9; i++) expect(isScheduled('c-b12', addDays(START, i), s)).toBe(false);
  });

  it('delete removes it with its logs, reminders and tips', () => {
    let s = setLog(withB12(), START, 'c-b12', 'done');
    s = setLog(s, START, 'vitaminD', 'done');
    s = addTip(s, 'c-b12', 'Take with breakfast');
    s = deleteRoutine(s, 'c-b12');
    expect(s.customRoutines).toHaveLength(0);
    expect(s.logs[START]).toEqual({ vitaminD: expect.anything() });
    expect(s.tips.some((t) => t.category === 'c-b12')).toBe(false);
    expect(s.routines['c-b12']).toBeUndefined();
  });

  it('shares a notification with built-ins at the same time and uses its own name', () => {
    const s = withB12();
    const day = scheduledOn(START, s).includes('iron') ? START : addDays(START, 1);
    const slot = slotsFor(day, s).find((x) => x.time === '21:00')!;
    expect(slot.activities).toContain('c-b12');
    expect(reminderText(['c-b12'], withB12({ note: 'With breakfast.' })).body).toBe('Time for your Vitamin B12, Friend. With breakfast.');
    expect(dailySummary(s, START)).toContain('magnesium and vitamin B12.');
  });

  it('survives a backup round trip, and old backups without custom routines still load', () => {
    const s = setLog(withB12({ frequency: { type: 'weekdays', days: [0, 3] }, color: 'clay', icon: 'leaf' }), START, 'c-b12', 'done');
    const back = sanitize(JSON.parse(JSON.stringify(s)));
    expect(back.customRoutines).toEqual(s.customRoutines);
    expect(back.routines['c-b12']).toEqual(s.routines['c-b12']);
    expect(back.logs[START]['c-b12']?.status).toBe('done');
    const old = JSON.parse(JSON.stringify(make())) as Record<string, unknown>;
    delete old.customRoutines;
    expect(sanitize(old).customRoutines).toEqual([]);
    // Junk entries are dropped instead of crashing the app.
    const junk = sanitize({ ...s, customRoutines: [{ id: 'bad' }, null, { ...s.customRoutines[0], plan: [] }] });
    expect(junk.customRoutines).toEqual([]);
  });
});

describe('check-in insights', () => {
  // 10 days from START: magnesium taken on even days only; sleep the next
  // morning is 5 after magnesium and 2 otherwise. Mood is always 3.
  const build = () => {
    let s = make('iron');
    for (let i = 0; i < 10; i++) {
      const d = addDays(START, i);
      if (i % 2 === 0) s = setLog(s, d, 'magnesium', 'done');
      else s = setLog(s, d, 'magnesium', 'missed');
      s = saveCheckIn(s, addDays(d, 1), { sleep: i % 2 === 0 ? 5 : 2, mood: 3 });
    }
    return s;
  };
  const today = addDays(START, 10);

  it('makes a daily series with gaps where she did not answer', () => {
    const series = checkInSeries(build(), today, 'sleep', 30);
    expect(series).toHaveLength(30);
    expect(series[series.length - 1]).toEqual({ date: today, value: 2 });
    expect(series.find((p) => p.date === START)?.value).toBeNull();
    expect(averageOf(series)).toEqual({ avg: 3.5, count: 10 });
  });

  it('matches sleep with the routine of the day before', () => {
    const [p] = patterns(build(), today, 'sleep');
    expect(p).toMatchObject({ activity: 'magnesium', dayBefore: true, withAvg: 5, withCount: 5, withoutAvg: 2, withoutCount: 5 });
  });

  it('shows nothing when there is no real difference or too few days', () => {
    expect(patterns(build(), today, 'mood')).toEqual([]);
    expect(patterns(build(), today, 'sleep', 60, 6)).toEqual([]);
  });
});

describe('reminders that share a time, or not', () => {
  it('groups only routines set to the same time, and splits them when a time changes', () => {
    let s = make('iron');
    // Defaults: iron + vitamin D at 9 PM, magnesium at 11 PM.
    expect(slotsFor(START, s).map((x) => [x.time, x.activities])).toEqual([
      ['21:00', ['iron', 'vitaminD']],
      ['23:00', ['magnesium']],
    ]);
    s = setReminder(s, 'vitaminD', { time: '08:30' });
    expect(slotsFor(START, s).map((x) => [x.time, x.activities])).toEqual([
      ['08:30', ['vitaminD']],
      ['21:00', ['iron']],
      ['23:00', ['magnesium']],
    ]);
    s = setReminder(s, 'magnesium', { time: '08:30' });
    expect(slotsFor(START, s)[0].activities).toEqual(['vitaminD', 'magnesium']);
  });

  it('lists each routine on its own line when several share a reminder', () => {
    const s = make('iron');
    const { title, body } = reminderText(['iron', 'vitaminD'], s);
    expect(title).toBe('Iron · Vitamin D');
    expect(body).toBe('Time for 2 things, Friend:\n• Iron — keep it 1–2 hours away from coffee or tea\n• Vitamin D');
  });
});

describe('reminder sound', () => {
  it('defaults to the chime, keeps a valid choice and ignores a bad one', () => {
    expect(defaultState().sound).toBe('chime');
    const base = JSON.parse(JSON.stringify(make('iron')));
    expect(sanitize({ ...base, sound: 'harp' }).sound).toBe('harp');
    expect(sanitize({ ...base, sound: 'airhorn' }).sound).toBe('chime');
    expect(sanitize({ ...base, sound: undefined }).sound).toBe('chime');
  });
});
