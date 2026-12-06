import { BellRing, ChevronRight, Heart, Info, Pill, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { ActivityCard } from '../components/ActivityCard';
import { CheckInSheet } from '../components/CheckInSheet';
import { LogRow } from '../components/DayDetailSheet';
import { Butterfly, Flower, Meadow, Sprig } from '../components/Decor';
import { ActivityBadge, Ring } from '../components/ui';
import { MISSED_DOSE_NOTE } from '../lib/content';
import { addDays, formatTime, formatWeekday, fromKey, minutesOf } from '../lib/dates';
import { joinNames, overdueToday } from '../lib/reminders';
import { scheduledOn } from '../lib/schedule';
import { consistency, statusOf } from '../lib/stats';
import { dailySummary, dayKind, greeting } from '../lib/summary';
import { allIds, configOf, currentIds, metaOf, toneOf } from '../lib/routines';
import { go } from '../state/nav';
import { useStore } from '../state/store';
import { useNotificationPrompt } from './useNotificationPrompt';

export function Today() {
  const { state, today, now } = useStore();
  const [checkIn, setCheckIn] = useState(false);
  const prompt = useNotificationPrompt();

  const planned = scheduledOn(today, state);
  const doneCount = planned.filter((a) => state.logs[today]?.[a]?.status === 'done').length;
  const kind = dayKind(state, today);
  const date = fromKey(today);

  // Scheduled routines first, rest days after, both in the usual order.
  const order = currentIds(state, today).sort((a, b) => Number(!planned.includes(a)) - Number(!planned.includes(b)));

  const overdue = overdueToday(state, now);
  const yesterday = addDays(today, -1);
  const catchUp = allIds(state).filter((a) => statusOf(a, yesterday, state, today) === 'unlogged');
  const score = consistency(state, today);
  const hasCheckIn = !!state.checkIns[today];
  const allDone = planned.length > 0 && doneCount === planned.length;

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-4 pb-2 pt-2">
        <div className="min-w-0">
          <p className="eyebrow mb-1.5">
            {date.toLocaleDateString(undefined, { weekday: 'long' })} · {date.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}
          </p>
          <h1 className="text-[34px] font-normal leading-[1.05] tracking-tight">
            {greeting(now)},<br />
            <span className="italic text-rose-deep">{state.profile.name}</span>
          </h1>
        </div>
        <div className="relative shrink-0">
          <Butterfly size={38} className="absolute -left-7 -top-5" />
          <Ring value={planned.length ? doneCount / planned.length : 0} size={68} stroke={5}>
            <div className="text-center leading-none">
              <span className="font-display text-[20px]">{doneCount}</span>
              <span className="text-[12px] text-muted">/{planned.length}</span>
            </div>
          </Ring>
        </div>
      </header>

      {/* Smart daily summary */}
      <section className="card relative overflow-hidden p-5" aria-label="Today’s summary">
        <div className={`absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-60 blur-2xl ${kind === 'mask' ? 'bg-rose-soft' : 'bg-sage-soft'}`} />
        <Sprig size={124} className="pointer-events-none absolute -bottom-4 -right-4 opacity-70" />
        <div className="relative">
          {kind && (
            <span className={`mb-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${kind === 'mask' ? 'bg-rose-soft text-rose-deep' : 'bg-sage-soft text-sage-deep'}`}>
              {kind === 'mask' ? <Sparkles size={13} /> : <Pill size={13} />}
              {kind === 'mask' ? 'Red light night' : 'Iron day'}
            </span>
          )}
          <p className="font-display text-[19px] leading-snug">{dailySummary(state, today)}</p>
        </div>
      </section>

      {allDone && (
        <section className="card relative overflow-hidden px-5 py-6 text-center" role="status">
          <Butterfly size={34} tone="rose" spot="honey" className="absolute left-5 top-4" />
          <Butterfly size={24} tone="sky" spot="lavender" delay={1.3} className="absolute right-7 top-9" />
          <div className="flex justify-center gap-1.5">
            <Flower size={18} tone="lavender" /><Flower size={22} tone="rose" /><Flower size={18} tone="honey" />
          </div>
          <p className="mt-2 font-display text-[21px]">All done for today</p>
          <p className="mt-1 text-[14px] text-muted">Every routine taken care of. Well done.</p>
        </section>
      )}

      {overdue.length > 0 && (
        <section className="flex items-start gap-3 rounded-3xl bg-honey-soft p-4" role="status">
          <BellRing size={18} className="mt-0.5 shrink-0 text-honey-deep" />
          <p className="text-[14px] leading-snug">
            <span className="font-semibold">Still waiting: </span>
            {joinNames(overdue, state)}
            <span className="text-muted"> — reminder was at {formatTime(configOf(state, overdue[0]).reminder.time)}.</span>
          </p>
        </section>
      )}

      {prompt.show && (
        <section className="card flex items-start gap-3 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-lavender-soft text-lavender-deep"><BellRing size={18} /></span>
          <div className="flex-1">
            <p className="text-[15px] font-semibold">Turn on gentle reminders?</p>
            <p className="mt-0.5 text-[13px] leading-snug text-muted">One quiet nudge at the times you choose, only for what’s scheduled that day.</p>
            <div className="mt-3 flex gap-2">
              <button type="button" className="btn-primary !min-h-[38px] !px-4 text-[13px]" onClick={prompt.enable}>Allow reminders</button>
              <button type="button" className="btn-ghost !min-h-[38px] !px-4 text-[13px]" onClick={() => go('settings')}>Learn more</button>
            </div>
          </div>
          <button type="button" onClick={prompt.dismiss} aria-label="Dismiss" className="text-muted"><X size={18} /></button>
        </section>
      )}

      {catchUp.length > 0 && (
        <section className="card p-5" aria-label="Yesterday">
          <p className="eyebrow">From yesterday</p>
          <p className="mt-1 text-[14px] text-muted">These weren’t logged. Did you get to them?</p>
          <ul className="mt-1 divide-y divide-line/70">{catchUp.map((a) => <LogRow key={a} activity={a} date={yesterday} />)}</ul>
          <p className="mt-2 flex gap-2 text-[12px] leading-snug text-muted"><Info size={13} className="mt-0.5 shrink-0" />{MISSED_DOSE_NOTE}</p>
        </section>
      )}

      <div className="space-y-4">
        {order.map((a, i) => <ActivityCard key={a} activity={a} index={i} />)}
      </div>

      {/* Daily check-in */}
      <button type="button" onClick={() => setCheckIn(true)} className="card flex w-full items-center gap-4 p-5 text-left transition active:scale-[0.99]">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lavender-soft text-lavender-deep"><Heart size={20} strokeWidth={1.6} /></span>
        <span className="flex-1">
          <span className="block text-[16px] font-semibold">{hasCheckIn ? 'Today’s check-in saved' : 'How are you today?'}</span>
          <span className="block text-[13px] text-muted">{hasCheckIn ? 'Tap to edit — private to this phone' : 'An optional, private 20-second check-in'}</span>
        </span>
        <ChevronRight size={18} className="text-muted" />
      </button>

      {/* Weekly consistency */}
      <section className="card flex items-center gap-4 p-5" aria-label="Weekly consistency">
        <Ring value={(score.score ?? 0) / 100} size={72} stroke={6} color="rgb(var(--lavender-deep))">
          <span className="font-display text-[19px]">{score.score === null ? '–' : `${score.score}%`}</span>
        </Ring>
        <div className="flex-1">
          <p className="eyebrow">This week’s rhythm</p>
          <p className="mt-1 text-[14px] leading-snug">{score.message}</p>
        </div>
      </section>

      <TomorrowAndWeek />
      <div className="relative -mb-2 pt-2">
        <Butterfly size={22} tone="honey" spot="rose" delay={0.8} className="absolute left-[58%] top-0" />
        <Meadow className="h-16 opacity-80" />
      </div>
      <CheckInSheet open={checkIn} onClose={() => setCheckIn(false)} date={today} />
    </div>
  );
}

function TomorrowAndWeek() {
  const { state, today } = useStore();
  const tomorrow = addDays(today, 1);
  const tPlanned = scheduledOn(tomorrow, state);
  const tKind = dayKind(state, tomorrow);
  const firstTime = tPlanned.length
    ? tPlanned.map((a) => configOf(state, a).reminder.time).sort((x, y) => minutesOf(x) - minutesOf(y))[0]
    : null;

  return (
    <>
      <section className="card p-5" aria-label="Tomorrow">
        <p className="eyebrow">Tomorrow · {formatWeekday(tomorrow, 'long')}</p>
        <p className="mt-1 font-display text-[20px]">
          {tKind === 'mask' ? 'Red light mask night' : tKind === 'iron' ? 'An iron day' : tPlanned.length ? 'Your routines' : 'Nothing scheduled'}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {tPlanned.map((a) => (
            <span key={a} className={`inline-flex items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-[13px] font-semibold ${toneOf(state, a).soft} ${toneOf(state, a).text}`}>
              <ActivityBadge activity={a} size="sm" /> {metaOf(state, a).name}
            </span>
          ))}
        </div>
        {firstTime && <p className="mt-3 text-[12px] text-muted">First reminder at {formatTime(firstTime)}.</p>}
      </section>

      <section className="card p-5" aria-label="Next 7 days">
        <div className="mb-3 flex items-center justify-between">
          <p className="eyebrow">Next 7 days</p>
          <button type="button" onClick={() => go('calendar')} className="text-[13px] font-semibold text-lavender-deep">Calendar</button>
        </div>
        <ol className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 7 }, (_, i) => addDays(today, i + 1)).map((d) => {
            const k = dayKind(state, d);
            const p = scheduledOn(d, state);
            return (
              <li key={d} className={`flex flex-col items-center gap-1.5 rounded-2xl py-2.5 ${k === 'mask' ? 'bg-rose-soft' : k === 'iron' ? 'bg-sage-soft' : 'bg-beige/50'}`}>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">{formatWeekday(d, 'narrow')}</span>
                <span className="font-display text-[16px] leading-none">{fromKey(d).getDate()}</span>
                <span className="flex max-w-full flex-wrap justify-center gap-0.5 px-1">
                  {p.map((a) => <span key={a} className={`h-1.5 w-1.5 rounded-full ${toneOf(state, a).dot}`} />)}
                </span>
                <span className={`text-[9px] font-bold uppercase ${k === 'mask' ? 'text-rose-deep' : 'text-sage-deep'}`}>{k === 'mask' ? 'Mask' : k === 'iron' ? 'Iron' : ''}</span>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
