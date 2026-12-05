import { Check, ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { useState } from 'react';
import { DayDetailSheet } from '../components/DayDetailSheet';
import { ActivityBadge, PageHeader } from '../components/ui';
import { addDays, addMonths, daysInMonth, dayOfWeek, formatMonth, formatWeekday, fromKey, startOfMonth, startOfWeek, type DateKey } from '../lib/dates';
import { scheduledOn, startDate } from '../lib/schedule';
import { activityStreak, bestDayStreak, dayStreak, statusOf, tally, totalCompleted, type Tally } from '../lib/stats';
import { dayKind } from '../lib/summary';
import { allIds, metaOf, toneOf } from '../lib/routines';
import { useStore } from '../state/store';

export function Calendar() {
  const { state, today } = useStore();
  const [month, setMonth] = useState(startOfMonth(today));
  const [selected, setSelected] = useState<DateKey | null>(null);

  const weekStart = state.profile.weekStartsOn;
  const first = month;
  const lead = (dayOfWeek(first) - weekStart + 7) % 7;
  const cells: (DateKey | null)[] = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: daysInMonth(month) }, (_, i) => addDays(first, i)),
  ];
  while (cells.length % 7) cells.push(null);
  const headers = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(today, weekStart), i));

  return (
    <div>
      <PageHeader eyebrow="Calendar & history" title="Your rhythm" />

      <section className="card p-4" aria-label="Monthly calendar">
        <div className="mb-3 flex items-center justify-between px-1">
          <button type="button" onClick={() => setMonth(addMonths(month, -1))} className="grid h-10 w-10 place-items-center rounded-full bg-beige/60" aria-label="Previous month">
            <ChevronLeft size={18} />
          </button>
          <div className="text-center">
            <h2 className="text-[20px] font-medium">{formatMonth(month)}</h2>
            {month !== startOfMonth(today) && (
              <button type="button" onClick={() => setMonth(startOfMonth(today))} className="text-[12px] font-semibold text-lavender-deep">Back to today</button>
            )}
          </div>
          <button type="button" onClick={() => setMonth(addMonths(month, 1))} className="grid h-10 w-10 place-items-center rounded-full bg-beige/60" aria-label="Next month">
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center" role="grid">
          {headers.map((d) => (
            <div key={d} className="pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted" role="columnheader">{formatWeekday(d, 'narrow')}</div>
          ))}
          {cells.map((d, i) => (d ? <DayCell key={d} date={d} onOpen={setSelected} /> : <div key={`e${i}`} />))}
        </div>

        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-line/70 px-1 pt-3 text-[12px] text-muted">
          <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-sage-soft ring-1 ring-sage" /> Iron day</li>
          <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-rose-soft ring-1 ring-rose" /> Mask day</li>
          <li className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-lavender-deep" /> Magnesium</li>
          <li className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-honey-deep" /> Vitamin D</li>
          {state.customRoutines.map((r) => (
            <li key={r.id} className="flex items-center gap-1.5"><span className={`h-1.5 w-1.5 rounded-full ${toneOf(state, r.id).dot}`} /> {r.name}</li>
          ))}
          <li className="flex items-center gap-1.5"><Check size={12} className="text-sage-deep" strokeWidth={3} /> All done</li>
          <li className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full ring-[1.5px] ring-rose-deep" /> Missed</li>
        </ul>
      </section>

      <History />
      <DayDetailSheet date={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function DayCell({ date, onOpen }: { date: DateKey; onOpen: (d: DateKey) => void }) {
  const { state, today } = useStore();
  const kind = dayKind(state, date);
  const planned = scheduledOn(date, state);
  const statuses = planned.map((a) => ({ a, s: statusOf(a, date, state, today) }));
  const allDone = planned.length > 0 && statuses.every((x) => x.s === 'done');
  const anyMissed = statuses.some((x) => x.s === 'missed' || x.s === 'unlogged');
  const isToday = date === today;
  const bg = kind === 'mask' ? 'bg-rose-soft' : kind === 'iron' ? 'bg-sage-soft' : '';
  const label = `${fromKey(date).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}. ${
    kind ? (kind === 'iron' ? 'Iron day' : 'Mask day') : planned.length ? `${planned.length} scheduled` : 'Nothing scheduled'
  }${allDone ? ', all done' : anyMissed ? ', something missed' : ''}`;

  return (
    <button
      type="button"
      onClick={() => onOpen(date)}
      aria-label={label}
      className={`relative flex aspect-[0.82] flex-col items-center justify-start gap-1 rounded-2xl pt-1.5 transition active:scale-95 ${bg} ${
        date > today ? 'opacity-70' : ''
      } ${isToday ? 'ring-2 ring-ink/80' : ''}`}
    >
      <span className={`text-[14px] leading-none ${isToday ? 'font-bold' : 'font-medium'}`}>{fromKey(date).getDate()}</span>
      <span className="flex max-w-full flex-wrap justify-center gap-[3px] px-1">
        {statuses.map(({ a, s }) => (
          <span
            key={a}
            className={`h-[5px] w-[5px] rounded-full ${
              s === 'done' ? toneOf(state, a).dot : s === 'missed' || s === 'unlogged' ? 'bg-transparent ring-[1.5px] ring-rose-deep' : `${toneOf(state, a).bg} opacity-50`
            }`}
          />
        ))}
      </span>
      {allDone && <Check size={12} strokeWidth={3} className="text-sage-deep" />}
    </button>
  );
}

const pct = (t: Tally) => (t.rate === null ? '–' : `${Math.round(t.rate * 100)}%`);

function History() {
  const { state, today } = useStore();
  const start = startDate(state);
  const totals = totalCompleted(state);
  const all = start ? tally(start, today, state, today) : null;
  const week = tally(addDays(today, -6), today, state, today);
  const monthT = tally(startOfMonth(today), today, state, today);
  const streak = dayStreak(state, today);
  const best = bestDayStreak(state, today);

  return (
    <section className="mt-8" aria-label="History">
      <h2 className="mb-3 px-1 text-[24px] font-normal">History</h2>

      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="eyebrow">Overall</p>
          <p className="mt-1 font-display text-[32px] leading-none">{all ? pct(all) : '–'}</p>
          <p className="mt-1 text-[12px] text-muted">{all ? `${all.done} of ${all.due} scheduled completed` : 'Starts with your first day'}</p>
        </div>
        <div className="card p-4">
          <p className="eyebrow flex items-center gap-1"><Flame size={12} /> Streak</p>
          <p className="mt-1 font-display text-[32px] leading-none">{streak}<span className="text-[15px] text-muted"> {streak === 1 ? 'day' : 'days'}</span></p>
          <p className="mt-1 text-[12px] text-muted">Best so far: {best} {best === 1 ? 'day' : 'days'}</p>
        </div>
        <div className="card p-4">
          <p className="eyebrow">Last 7 days</p>
          <p className="mt-1 font-display text-[26px] leading-none">{pct(week)}</p>
          <p className="mt-1 text-[12px] text-muted">{week.done} of {week.due} completed</p>
        </div>
        <div className="card p-4">
          <p className="eyebrow">This month</p>
          <p className="mt-1 font-display text-[26px] leading-none">{pct(monthT)}</p>
          <p className="mt-1 text-[12px] text-muted">{monthT.done} of {monthT.due} completed</p>
        </div>
      </div>

      <div className="card mt-3 divide-y divide-line/70">
        {allIds(state).map((a) => {
          const meta = metaOf(state, a);
          const stopped = state.customRoutines.find((r) => r.id === a)?.end != null;
          const t = start ? tally(start, today, state, today, [a]) : null;
          const s = activityStreak(a, state, today);
          return (
            <div key={a} className="flex items-center gap-3 px-4 py-3.5">
              <ActivityBadge activity={a} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="break-words text-[15px] font-semibold leading-tight">{meta.name}{stopped && <span className="font-normal text-muted"> · stopped</span>}</p>
                <p className="text-[12px] text-muted">
                  {totals[a]} {totals[a] === 1 ? meta.noun : `${meta.noun}s`} completed · {t?.due ?? 0} scheduled so far
                  {t && t.missed > 0 && ` · ${t.missed} missed`}
                </p>
              </div>
              <div className="text-right">
                <p className={`font-display text-[18px] leading-none ${toneOf(state, a).text}`}>{t ? pct(t) : '–'}</p>
                <p className="mt-0.5 text-[11px] text-muted">{s} in a row</p>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 px-1 text-[12px] leading-snug text-muted">
        Percentages compare what was completed with what was scheduled. Rest days and paused routines never count against you, and today only counts once you’ve logged it.
      </p>
    </section>
  );
}
