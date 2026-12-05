import { Check, Info, RotateCcw, X } from 'lucide-react';
import { setLog } from '../lib/actions';
import { MISSED_DOSE_NOTE } from '../lib/content';
import { allIds, configOf, metaOf } from '../lib/routines';
import { formatLong, type DateKey } from '../lib/dates';
import { isPaused, isScheduled } from '../lib/schedule';
import { statusOf, type Status } from '../lib/stats';
import { dayKind } from '../lib/summary';
import type { ActivityId } from '../lib/types';
import { useStore } from '../state/store';
import { CHECKIN_FIELDS } from './CheckInSheet';
import { ActivityBadge, Sheet } from './ui';

export const STATUS_LABEL: Record<Status, string> = {
  done: 'Completed',
  missed: 'Missed',
  unlogged: 'Not logged',
  pending: 'Not yet',
  upcoming: 'Upcoming',
  off: 'Not scheduled',
};

/** One routine on one day, with buttons to log it — used for past days too ("complete later"). */
export function LogRow({ activity, date }: { activity: ActivityId; date: DateKey }) {
  const { state, today, update } = useStore();
  const s = statusOf(activity, date, state, today);
  const future = date > today;
  const paused = isPaused(date, configOf(state, activity).pauses);
  const name = metaOf(state, activity).name;
  const at = state.logs[date]?.[activity]?.at;
  const set = (v: 'done' | 'missed' | null) => update((st) => setLog(st, date, activity, v));

  return (
    <li className="flex items-center gap-3 py-3">
      <ActivityBadge activity={activity} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="break-words text-[15px] font-semibold leading-tight">{name}</p>
        <p className={`text-[12px] ${s === 'done' ? 'text-sage-deep' : s === 'missed' || s === 'unlogged' ? 'text-rose-deep' : 'text-muted'}`}>
          {paused && s === 'off' ? 'Paused' : STATUS_LABEL[s]}
          {s === 'done' && at && ` · ${new Date(at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`}
        </p>
      </div>
      {!future && (
        <div className="flex gap-1.5">
          {s === 'done' || s === 'missed' ? (
            <button type="button" onClick={() => set(null)} className="btn-ghost h-10 w-10 !min-h-0 !px-0" aria-label={`Clear ${name} log`}>
              <RotateCcw size={15} />
            </button>
          ) : null}
          {s !== 'done' && (
            <button type="button" onClick={() => set('done')} className="btn h-10 !min-h-0 bg-sage-soft !px-3 text-sage-deep" aria-label={`Mark ${name} done`}>
              <Check size={15} /> Done
            </button>
          )}
          {s !== 'missed' && s !== 'done' && s !== 'off' && (
            <button type="button" onClick={() => set('missed')} className="btn h-10 !min-h-0 bg-rose-soft !px-3 text-rose-deep" aria-label={`Mark ${name} missed`}>
              <X size={15} />
            </button>
          )}
        </div>
      )}
    </li>
  );
}

export function DayDetailSheet({ date, onClose }: { date: DateKey | null; onClose: () => void }) {
  const { state, today } = useStore();
  if (!date) return null;
  const kind = dayKind(state, date);
  const planned = allIds(state).filter((a) => isScheduled(a, date, state) || state.logs[date]?.[a]);
  const check = state.checkIns[date];
  const anyMissed = planned.some((a) => ['missed', 'unlogged'].includes(statusOf(a, date, state, today)));

  return (
    <Sheet open onClose={onClose} title={formatLong(date)}>
      <p className="-mt-2 mb-3 text-[13px] text-muted">
        {kind === null ? (planned.length ? 'Your routines' : 'Before your routine started.') : kind === 'iron' ? 'Iron day' : 'Red light mask day'}
        {date > today && ' · You can log this day when it arrives.'}
      </p>
      {planned.length ? (
        <ul className="divide-y divide-line/70">{planned.map((a) => <LogRow key={a} activity={a} date={date} />)}</ul>
      ) : (
        <p className="py-6 text-center text-muted">Nothing scheduled.</p>
      )}
      {anyMissed && (
        <p className="mt-3 flex gap-2 rounded-2xl bg-beige/60 p-3 text-[12px] leading-snug text-muted">
          <Info size={14} className="mt-0.5 shrink-0" /> {MISSED_DOSE_NOTE}
        </p>
      )}
      {check && (
        <div className="mt-4 rounded-2xl bg-lavender-soft/60 p-4">
          <p className="eyebrow mb-2">Check-in</p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[13px]">
            {CHECKIN_FIELDS.filter((f) => check[f.key]).map((f) => (
              <div key={f.key} className="flex justify-between gap-2">
                <dt className="text-muted">{f.label.replace('How are you feeling?', 'Feeling')}</dt>
                <dd className="font-semibold">{f.words[(check[f.key] as number) - 1]}</dd>
              </div>
            ))}
          </dl>
          {check.note && <p className="mt-2 text-[13px] italic text-ink/80">“{check.note}”</p>}
        </div>
      )}
      <div className="h-4" />
    </Sheet>
  );
}
