import { Info } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CheckInInsights } from '../components/CheckInInsights';
import { PageHeader, Ring, ActivityBadge } from '../components/ui';
import { addDays } from '../lib/dates';
import { consistency, monthlySeries, tally, weeklySeries, type SeriesPoint } from '../lib/stats';
import { allIds, metaOf, toneOf } from '../lib/routines';
import type { ActivityId } from '../lib/types';
import { useStore } from '../state/store';

/*
 * Chart design note: the brand colours are soft and close together, so no chart
 * asks the reader to tell colours apart. Every chart shows one series, and the
 * per-routine view uses small labelled charts instead of a multi-colour legend.
 */

const axis = { fontSize: 11, fill: 'rgb(var(--muted))' };

function ChartTooltip({ active, payload, unit }: { active?: boolean; payload?: { value: number | null; payload: SeriesPoint }[]; unit: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  const range = `${new Date(p.payload.from + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${new Date(p.payload.to + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  return (
    <div className="rounded-xl bg-ink px-3 py-2 text-[12px] text-ivory shadow-lift">
      <p className="opacity-70">{range}</p>
      <p className="font-semibold">{p.value === null ? 'Nothing scheduled yet' : `${p.value}${unit}`}</p>
    </div>
  );
}

function RateBars({ data, dataKey, color, height = 180, compact = false }: { data: SeriesPoint[]; dataKey: 'rate' | ((p: SeriesPoint) => number | null); color: string; height?: number; compact?: boolean }) {
  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap={compact ? '18%' : '28%'}>
          <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="0" />
          <XAxis dataKey="label" tick={compact ? false : axis} axisLine={false} tickLine={false} interval={data.length > 6 ? 1 : 0} height={compact ? 4 : 24} />
          <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tick={axis} axisLine={false} tickLine={false} width={42} unit="%" hide={compact} />
          <Tooltip cursor={{ fill: 'rgb(var(--beige) / 0.6)' }} content={<ChartTooltip unit="%" />} />
          <Bar dataKey={dataKey} fill={color} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Insights() {
  const { state, today } = useStore();
  // Leave out periods before her routine began, so charts don't open with empty space.
  const sinceStart = (d: SeriesPoint[]) => {
    const i = d.findIndex((p) => p.rate !== null || p.to >= today);
    return i < 0 ? d : d.slice(i);
  };
  const weeks = sinceStart(weeklySeries(state, today, 8));
  const months = sinceStart(monthlySeries(state, today, 6));
  const score = consistency(state, today);
  const from30 = addDays(today, -29);
  const ids = allIds(state);
  const supplementIds = ids.filter((a) => a !== 'mask' && state.customRoutines.find((r) => r.id === a)?.kind !== 'activity');
  const supp = tally(from30, today, state, today, supplementIds);
  const mask = tally(from30, today, state, today, ['mask']);
  // Stopped routines only appear while they still have data in the chart window.
  const shown = ids.filter((a) => {
    const r = state.customRoutines.find((c) => c.id === a);
    return !r || r.end === null || weeks.some((w) => w.per[a] !== null);
  });
  const per = Object.fromEntries(shown.map((a) => [a, tally(from30, today, state, today, [a])])) as Record<ActivityId, ReturnType<typeof tally>>;
  const pct = (r: number | null) => (r === null ? '–' : `${Math.round(r * 100)}%`);
  const missedTotal = weeks.reduce((n, w) => n + w.missed, 0);

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Progress & insights" title="Gently, consistently" />

      <section className="card flex items-center gap-5 p-5" aria-label="Weekly consistency score">
        <Ring value={(score.score ?? 0) / 100} size={96} stroke={7} color="rgb(var(--lavender-deep))">
          <div className="text-center">
            <p className="font-display text-[26px] leading-none">{score.score ?? '–'}</p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{score.score === null ? 'score' : '% week'}</p>
          </div>
        </Ring>
        <div className="flex-1">
          <p className="eyebrow">Consistency score</p>
          <p className="mt-1 font-display text-[18px] leading-snug">{score.message}</p>
          <p className="mt-1 text-[12px] text-muted">{score.tally.done} of {score.tally.due} scheduled in the last 7 days</p>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="eyebrow">Supplements</p>
          <p className="mt-1 font-display text-[28px] leading-none">{pct(supp.rate)}</p>
          <p className="mt-1 text-[12px] text-muted">{supp.done}/{supp.due} · last 30 days</p>
        </div>
        <div className="card p-4">
          <p className="eyebrow">Red light mask</p>
          <p className="mt-1 font-display text-[28px] leading-none">{pct(mask.rate)}</p>
          <p className="mt-1 text-[12px] text-muted">{mask.done}/{mask.due} sessions · 30 days</p>
        </div>
      </div>

      <CheckInInsights />

      <section className="card p-5" aria-label="Weekly completion rate">
        <h2 className="text-[18px] font-medium">Weekly completion</h2>
        <p className="mb-3 text-[12px] text-muted">Share of scheduled routines completed each week</p>
        <RateBars data={weeks} dataKey="rate" color="rgb(var(--sage-deep))" />
      </section>

      <section className="card p-5" aria-label="Monthly adherence">
        <h2 className="text-[18px] font-medium">Monthly adherence</h2>
        <p className="mb-3 text-[12px] text-muted">All routines, month by month</p>
        <RateBars data={months} dataKey="rate" color="rgb(var(--lavender-deep))" />
      </section>

      <section className="card p-5" aria-label="Consistency by routine">
        <h2 className="text-[18px] font-medium">By routine</h2>
        <p className="mb-4 text-[12px] text-muted">Weekly completion · 30-day rate on the right</p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-5">
          {shown.map((a) => (
            <div key={a} className="min-w-0">
              <div className="mb-1 flex items-center gap-2">
                <ActivityBadge activity={a} size="sm" />
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold leading-tight">{metaOf(state, a).name}</span>
                <span className="font-display text-[15px]">{pct(per[a].rate)}</span>
              </div>
              <RateBars data={weeks} dataKey={(p) => p.per[a] ?? null} color={toneOf(state, a).fill} height={70} compact />
            </div>
          ))}
        </div>
      </section>

      <section className="card p-5" aria-label="Missed over time">
        <h2 className="text-[18px] font-medium">Missed over time</h2>
        <p className="mb-3 text-[12px] text-muted">
          Scheduled items not completed each week (marked missed or never logged) · {missedTotal} in {weeks.length} {weeks.length === 1 ? 'week' : 'weeks'}
        </p>
        <div style={{ height: 150 }} className="-ml-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeks} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="28%">
              <CartesianGrid vertical={false} stroke="rgb(var(--line))" />
              <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} interval={weeks.length > 6 ? 1 : 0} />
              <YAxis allowDecimals={false} tick={axis} axisLine={false} tickLine={false} width={42} />
              <Tooltip cursor={{ fill: 'rgb(var(--beige) / 0.6)' }} content={<ChartTooltip unit=" not completed" />} />
              <Bar dataKey="missed" fill="rgb(var(--rose-deep))" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <details className="card group p-5">
        <summary className="cursor-pointer list-none text-[15px] font-semibold">Show numbers as a table</summary>
        <div className="-mx-1 mt-3 overflow-x-auto px-1">
        <table className="w-full whitespace-nowrap text-left text-[12px] [&_td]:pr-3 [&_th]:pr-3">
          <thead className="text-muted">
            <tr>
              <th className="py-1 font-semibold">Week of</th><th>All</th>
              {shown.map((a) => <th key={a}>{metaOf(state, a).short}</th>)}
              <th>Missed</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.from} className="border-t border-line/70">
                <td className="py-1.5">{w.label}</td>
                <td>{w.rate === null ? '–' : `${w.rate}%`}</td>
                {shown.map((a) => <td key={a}>{w.per[a] == null ? '–' : `${w.per[a]}%`}</td>)}
                <td>{w.missed}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </details>

      <p className="flex gap-2 px-1 text-[12px] leading-snug text-muted">
        <Info size={14} className="mt-0.5 shrink-0" />
        These numbers describe how often you followed your routine and how you said you felt. They don’t measure health results — please talk to a healthcare professional about those.
      </p>
    </div>
  );
}
