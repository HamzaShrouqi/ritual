import { Check, ChevronRight, Clock, Lightbulb, PauseCircle, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { setLog } from '../lib/actions';
import { COFFEE_TIP, CUSTOM_ROUTINE_TIP } from '../lib/content';
import { diffDays, formatTime } from '../lib/dates';
import { configOf, customOf, metaOf, toneOf } from '../lib/routines';
import { isPaused } from '../lib/schedule';
import { statusOf } from '../lib/stats';
import { restLine } from '../lib/summary';
import type { ActivityId } from '../lib/types';
import { go } from '../state/nav';
import { useStore } from '../state/store';
import { ActivityBadge } from './ui';

/** Picks one tip for the day, rotating through her visible tips. */
function useDailyTip(activity: ActivityId) {
  const { state, today } = useStore();
  const tips = state.tips.filter((t) => t.category === activity && !t.hidden);
  if (!tips.length) return customOf(state, activity) ? { text: CUSTOM_ROUTINE_TIP } : null;
  const featured = tips.filter((t) => t.featured);
  const pool = featured.length && diffDays('2020-01-01', today) % 3 === 0 ? featured : tips;
  return pool[Math.abs(diffDays('2020-01-01', today)) % pool.length];
}

export function ActivityCard({ activity, index }: { activity: ActivityId; index: number }) {
  const { state, today, update, showToast } = useStore();
  const [celebrate, setCelebrate] = useState(0);
  const meta = metaOf(state, activity);
  const tone = toneOf(state, activity);
  const custom = customOf(state, activity);
  const config = configOf(state, activity);
  const status = statusOf(activity, today, state, today);
  const paused = isPaused(today, config.pauses);
  const log = state.logs[today]?.[activity];
  const scheduled = status !== 'off' || log?.status === 'done';
  const tip = useDailyTip(activity);
  const reminder = config.reminder;

  const mark = (s: 'done' | 'missed' | null) => {
    const prev = log?.status ?? null;
    update((st) => setLog(st, today, activity, s));
    if (s === 'done') {
      setCelebrate((n) => n + 1);
      navigator.vibrate?.(12);
    }
    if (s === 'missed') {
      showToast(`${meta.name} marked as missed. No need to double up next time.`, {
        label: 'Undo',
        run: () => update((st) => setLog(st, today, activity, prev)),
      });
    }
  };

  const done = status === 'done';
  const missed = status === 'missed';

  let line: string;
  if (done) line = `${meta.doneLabel} at ${new Date(log!.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
  else if (missed) line = 'Marked as missed today.';
  else if (paused) line = 'Paused. Resume any time in Settings.';
  else if (!scheduled) line = restLine(activity, state, today);
  else line = activity === 'mask' ? `Scheduled tonight · ${state.mask.sessionMinutes}-minute session` : 'Scheduled for today';

  return (
    <article
      className={`card animate-fade-up overflow-hidden transition-all duration-500 ${!scheduled ? 'opacity-[0.82]' : ''}`}
      style={{ animationDelay: `${index * 60}ms` }}
      aria-label={`${meta.name}: ${line}`}
    >
      <div className="flex items-start gap-4 p-5 pb-4">
        <div className="relative">
          <ActivityBadge activity={activity} size="lg" muted={!scheduled} />
          {done && (
            <span key={celebrate} className="absolute -bottom-1 -right-1 grid h-6 w-6 animate-pop place-items-center rounded-full bg-sage-deep text-white ring-[3px] ring-card">
              <Check size={14} strokeWidth={3} />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="break-words text-[21px] font-medium leading-tight">{meta.name}</h3>
            {paused && <PauseCircle size={16} className="text-muted" aria-label="Paused" />}
          </div>
          <p className={`mt-0.5 text-[14px] ${done ? `${tone.text} font-semibold` : missed ? 'font-medium text-rose-deep' : 'text-muted'}`}>{line}</p>
          {custom?.note && <p className="mt-1 text-[13px] leading-snug text-ink/75">{custom.note}</p>}
          {scheduled && !done && !missed && reminder.enabled && (
            <p className="mt-1 flex items-center gap-1 text-[12px] text-muted/90">
              <Clock size={12} /> Reminder {formatTime(reminder.time)}
            </p>
          )}
        </div>
      </div>

      {activity === 'iron' && scheduled && !done && (
        <p className="mx-5 mb-3 rounded-2xl bg-honey-soft px-4 py-3 text-[13px] leading-snug text-ink/85">{COFFEE_TIP}</p>
      )}

      {scheduled && (
        <div className="px-5 pb-4">
          {done ? (
            <div className="relative flex items-center gap-2">
              <div className={`relative flex min-h-[52px] flex-1 items-center justify-center gap-2 overflow-hidden rounded-2xl ${tone.soft} ${tone.text} text-[15px] font-semibold`}>
                <span key={celebrate} className={`pointer-events-none absolute h-16 w-16 rounded-full ${tone.bg} ${celebrate ? 'animate-ripple' : 'opacity-0'}`} />
                <Check size={18} strokeWidth={2.5} className="relative" />
                <span className="relative">{meta.doneLabel}</span>
              </div>
              <button type="button" onClick={() => mark(null)} className="btn-ghost h-[52px] w-[52px] !px-0" aria-label={`Undo ${meta.name}`}>
                <RotateCcw size={17} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => mark('done')}
                className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-ink text-[15px] font-semibold text-ivory transition active:scale-[0.98]"
              >
                <Check size={18} strokeWidth={2.2} />
                {missed ? `${meta.doneLabel} after all` : meta.verb}
              </button>
              {missed ? (
                <button type="button" onClick={() => mark(null)} className="btn-ghost h-[52px] w-[52px] !px-0" aria-label={`Undo missed for ${meta.name}`}>
                  <RotateCcw size={17} />
                </button>
              ) : (
                <button type="button" onClick={() => mark('missed')} className="btn-ghost h-[52px] !rounded-2xl !px-4 text-muted" aria-label={`Mark ${meta.name} as missed`}>
                  <X size={16} /> Missed
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {tip && (
        <button
          type="button"
          onClick={() => go('tips')}
          className="flex w-full items-start gap-3 border-t border-line/70 px-5 py-3.5 text-left text-[13px] leading-snug text-muted transition hover:bg-beige/30"
        >
          <Lightbulb size={15} className={`mt-0.5 shrink-0 ${tone.text}`} />
          <span className="flex-1">{tip.text}</span>
          <ChevronRight size={15} className="mt-0.5 shrink-0 opacity-60" />
        </button>
      )}
    </article>
  );
}
