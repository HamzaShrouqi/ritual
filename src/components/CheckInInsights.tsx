import { HeartHandshake, Info } from 'lucide-react';
import { useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { averageOf, checkInSeries, patterns, type CheckInField, type CheckInPoint, type Pattern } from '../lib/checkins';
import { formatShort } from '../lib/dates';
import { customOf, sentenceName } from '../lib/routines';
import type { AppState } from '../lib/types';
import { useStore } from '../state/store';
import { CHECKIN_FIELDS } from './CheckInSheet';
import { Segmented } from './ui';

const axis = { fontSize: 10, fill: 'rgb(var(--muted))' };
const NOUN: Record<CheckInField, string> = { feeling: 'you felt', energy: 'your energy was', mood: 'your mood was', sleep: 'you slept' };

const wordsOf = (field: CheckInField) => CHECKIN_FIELDS.find((f) => f.key === field)!.words;
const wordFor = (field: CheckInField, avg: number) => wordsOf(field)[Math.min(5, Math.max(1, Math.round(avg))) - 1];

function PointTooltip({ active, payload, field }: { active?: boolean; payload?: { payload: CheckInPoint }[]; field: CheckInField }) {
  if (!active || !payload?.length || payload[0].payload.value === null) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-xl bg-ink px-3 py-2 text-[12px] text-ivory shadow-lift">
      <p className="opacity-70">{formatShort(p.date)}</p>
      <p className="font-semibold">{wordFor(field, p.value!)}</p>
    </div>
  );
}

function patternSentence(state: AppState, field: CheckInField, p: Pattern) {
  const name = sentenceName(state, p.activity);
  const isActivity = p.activity === 'mask' || customOf(state, p.activity)?.kind === 'activity';
  const verb = isActivity ? 'did your' : 'took';
  const unit = (n: number) => (p.dayBefore ? `${n} ${n === 1 ? 'night' : 'nights'}` : `${n} ${n === 1 ? 'day' : 'days'}`);
  const lead = p.dayBefore ? `After days you ${verb} ${name}` : `On days you ${verb} ${name}`;
  const other = p.dayBefore ? 'after days you didn’t' : 'on days you didn’t';
  return (
    <>
      {lead}, {NOUN[field]} <b className="font-semibold text-ink">{wordFor(field, p.withAvg).toLowerCase()}</b> on average ({unit(p.withCount)}),
      compared with <b className="font-semibold text-ink">{wordFor(field, p.withoutAvg).toLowerCase()}</b> {other} ({unit(p.withoutCount)}).
    </>
  );
}

export function CheckInInsights() {
  const { state, today } = useStore();
  const [field, setField] = useState<CheckInField>('feeling');
  const series = checkInSeries(state, today, field, 30);
  const { avg, count } = averageOf(series);
  const found = patterns(state, today, field).slice(0, 3);
  const words = wordsOf(field);
  const data = series.map((p) => ({ ...p, label: formatShort(p.date) }));

  return (
    <section className="card p-5" aria-label="How you’ve been feeling">
      <h2 className="text-[18px] font-medium">How you’ve been feeling</h2>
      <p className="mb-3 text-[12px] text-muted">From your daily check-ins · last 30 days</p>

      <Segmented
        label="What to show"
        value={field}
        onChange={setField}
        options={CHECKIN_FIELDS.map((f) => ({ value: f.key, label: f.key === 'feeling' ? 'Feeling' : f.label.replace(' quality', '') }))}
      />

      {count < 2 ? (
        <div className="mt-4 flex items-start gap-3 rounded-2xl bg-lavender-soft/70 p-4">
          <HeartHandshake size={18} className="mt-0.5 shrink-0 text-lavender-deep" />
          <p className="text-[13px] leading-snug">
            {count === 0 ? 'No check-ins here yet.' : 'One check-in so far.'} Tap <span className="font-semibold">“How are you today?”</span> on
            the Today screen for a few days, and your chart will fill in here.
          </p>
        </div>
      ) : (
        <>
          <p className="mt-4 text-[14px]">
            Average: <span className="font-display text-[18px]">{wordFor(field, avg!)}</span>
            <span className="text-muted"> · {count} check-ins</span>
          </p>
          <div style={{ height: 170 }} className="-ml-1 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="rgb(var(--line))" />
                <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} interval={6} />
                <YAxis
                  domain={[1, 5]} ticks={[1, 3, 5]} tick={axis} axisLine={false} tickLine={false} width={58}
                  tickFormatter={(v: number) => words[v - 1]}
                />
                <Tooltip cursor={{ stroke: 'rgb(var(--muted) / 0.4)', strokeWidth: 1 }} content={<PointTooltip field={field} />} />
                <Line
                  type="linear" dataKey="value" stroke="rgb(var(--lavender-deep))" strokeWidth={2} connectNulls
                  dot={{ r: 4, fill: 'rgb(var(--lavender-deep))', stroke: 'rgb(var(--card))', strokeWidth: 2 }}
                  activeDot={{ r: 6, stroke: 'rgb(var(--card))', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}

      <div className="mt-4 border-t border-line/70 pt-4">
        <p className="eyebrow">Patterns</p>
        {found.length ? (
          <ul className="mt-2 space-y-2.5">
            {found.map((p) => (
              <li key={p.activity} className="text-[13px] leading-snug text-muted">{patternSentence(state, field, p)}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[13px] leading-snug text-muted">
            Nothing stands out yet. Patterns appear once there are at least 3 check-ins on days you did a routine and 3 on days you didn’t.
          </p>
        )}
        <p className="mt-3 flex gap-2 text-[11px] leading-snug text-muted">
          <Info size={12} className="mt-0.5 shrink-0" />
          {field === 'sleep' ? 'Sleep is matched with the routines of the day before. ' : ''}
          Patterns, not proof: many things affect how you feel.
        </p>
      </div>
    </section>
  );
}
