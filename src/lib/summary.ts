import { addDays, diffDays, formatShort, formatWeekday, type DateKey } from './dates';
import { customOf, joinList, metaOf, sentenceName } from './routines';
import { alternatingFor, nextScheduled, scheduledOn } from './schedule';
import type { ActivityId, AppState } from './types';

export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** A short, warm sentence describing today's routine. */
export function dailySummary(state: AppState, today: DateKey): string {
  const planned = scheduledOn(today, state);
  if (!planned.length) return 'Nothing is scheduled today. Enjoy a gentle rest day.';
  const done = planned.filter((a) => state.logs[today]?.[a]?.status === 'done');
  if (done.length === planned.length) return 'Everything for today is done. Beautifully kept — rest well tonight.';

  const left = planned.filter((a) => !state.logs[today]?.[a]); // not yet logged either way
  if (!left.length) return 'Everything for today is logged. Tomorrow is a fresh page — be gentle with yourself.';
  // Supplements are "taken"; the mask and activities she added are "done".
  const isActivity = (a: ActivityId) => a === 'mask' || customOf(state, a)?.kind === 'activity';
  const supplements = left.filter((a) => !isActivity(a));
  const activities = left.filter((a) => isActivity(a) && a !== 'mask');
  const list = joinList(supplements.map((a) => sentenceName(state, a)));
  const also = activities.length ? ` Also on your list: ${joinList(activities.map((a) => metaOf(state, a).name))}.` : '';
  if (left.includes('mask')) {
    return (supplements.length
      ? `Tonight is your red light therapy night! Don’t forget your ${list}.`
      : 'Tonight is your red light therapy night!') + also;
  }
  if (!supplements.length) return `Your routine for today: ${joinList(activities.map((a) => metaOf(state, a).name))}.`;
  if (left.includes('iron')) {
    return `Your routine for today is ready! Take your ${list}. Remember to keep iron away from coffee.${also}`;
  }
  if (done.length === 0) return `Your routine for today is ready: ${list}.${also}`;
  return `Lovely progress. Still to take today: ${list}.${also}`;
}

/** "Rest day. Next session tomorrow." style line for an unscheduled card. */
export function restLine(activity: ActivityId, state: AppState, today: DateKey): string {
  const next = nextScheduled(activity, today, state);
  if (!next) return 'Not scheduled.';
  const n = next === addDays(today, 1) ? 'tomorrow' : diffDays(today, next) <= 6 ? `on ${formatWeekday(next, 'long')}` : `on ${formatShort(next)}`;
  const noun = metaOf(state, activity).noun;
  return `Rest day. Next ${noun} ${n}.`;
}

export function dayKind(state: AppState, date: DateKey): 'iron' | 'mask' | null {
  return alternatingFor(date, state.schedule.segments);
}
