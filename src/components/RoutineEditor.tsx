import { Check, Minus, Plus, Square, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { addRoutine, deleteRoutine, stopRoutine, updateRoutine, type RoutineDraft } from '../lib/actions';
import { COLOR_TONES } from '../lib/content';
import { addDays, formatShort, formatWeekday, fromKey, isValidKey, maxKey, startOfWeek, type DateKey } from '../lib/dates';
import { configOf, currentFrequency, customOf, describeFrequency } from '../lib/routines';
import { customInCycle, customStart } from '../lib/schedule';
import { COLOR_NAMES, ICON_NAMES, type ActivityId, type ColorName, type CustomRoutine, type Frequency, type IconName } from '../lib/types';
import { useStore } from '../state/store';
import { ICONS, Segmented, Sheet, Toggle } from './ui';

type FreqType = Frequency['type'];

interface Form {
  name: string;
  kind: CustomRoutine['kind'];
  freqType: FreqType;
  every: number;
  days: number[];
  start: DateKey;
  reminderOn: boolean;
  time: string;
  icon: IconName;
  color: ColorName;
  note: string;
}

/** Suggests a colour that isn't used yet, so new routines are easy to tell apart. */
function freeColor(used: ColorName[]): ColorName {
  const order: ColorName[] = ['sky', 'clay', 'lavender', 'sage', 'rose', 'honey'];
  return order.find((c) => !used.includes(c)) ?? order[used.length % order.length];
}

function blankForm(today: DateKey, used: ColorName[]): Form {
  return { name: '', kind: 'supplement', freqType: 'daily', every: 2, days: [1, 3, 5], start: today, reminderOn: true, time: '21:00', icon: 'pill', color: freeColor(used), note: '' };
}

function formFrom(r: CustomRoutine, time: string, reminderOn: boolean): Form {
  const f = currentFrequency(r);
  return {
    name: r.name,
    kind: r.kind,
    freqType: f.type,
    every: f.type === 'interval' ? f.every : 2,
    days: f.type === 'weekdays' ? f.days : [1, 3, 5],
    start: customStart(r),
    reminderOn,
    time,
    icon: r.icon,
    color: r.color,
    note: r.note ?? '',
  };
}

const frequencyOf = (f: Form): Frequency =>
  f.freqType === 'daily' ? { type: 'daily' } : f.freqType === 'interval' ? { type: 'interval', every: f.every } : { type: 'weekdays', days: [...f.days].sort() };

const ICON_LABEL: Record<IconName, string> = {
  pill: 'Capsule', tablets: 'Tablets', droplet: 'Drops', leaf: 'Leaf', heart: 'Heart', sun: 'Sun',
  moon: 'Moon', sparkles: 'Sparkles', flower: 'Flower', dumbbell: 'Exercise', glass: 'Water', apple: 'Food',
};

/**
 * Add or edit a routine she chose herself (B12, omega-3, a walk, anything).
 * `routine` is null when closed, 'new' to add one, or the id of one to edit.
 */
export function RoutineEditor({ routine, onClose }: { routine: ActivityId | 'new' | null; onClose: () => void }) {
  const { state, update, today, showToast } = useStore();
  const existing = routine && routine !== 'new' ? customOf(state, routine) : undefined;
  const [form, setForm] = useState<Form>(() => blankForm(today, []));
  const [opened, setOpened] = useState<typeof routine>(null);

  // Reset the form each time the sheet opens.
  if (routine !== opened) {
    setOpened(routine);
    if (existing) {
      const cfg = configOf(state, existing.id);
      setForm(formFrom(existing, cfg.reminder.time, cfg.reminder.enabled));
    } else if (routine === 'new') {
      setForm(blankForm(today, state.customRoutines.filter((r) => r.end === null).map((r) => r.color)));
    }
  }

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const started = existing ? customStart(existing) <= today : false;
  const name = form.name.trim();
  const scheduleValid = isValidKey(form.start) && (form.freqType !== 'weekdays' || form.days.length > 0);
  const valid = !!name && scheduleValid;
  const frequency = frequencyOf(form);
  const frequencyChanged = existing && started && describeFrequency(currentFrequency(existing)) !== describeFrequency(frequency);

  // Preview the next 7 days with the settings as they are on screen.
  const previewFrom = scheduleValid ? maxKey(form.start, today) : today;
  const draftRoutine: CustomRoutine = {
    id: 'preview', name, kind: form.kind, icon: form.icon, color: form.color, end: null,
    plan: [{ from: started ? (frequencyChanged ? today : existing!.plan[existing!.plan.length - 1].from) : form.start, frequency }],
  };
  const preview = Array.from({ length: 7 }, (_, i) => addDays(previewFrom, i));

  const draft = (): RoutineDraft => ({
    name, kind: form.kind, icon: form.icon, color: form.color, note: form.note, frequency, start: form.start,
    reminder: { enabled: form.reminderOn, time: form.time },
  });

  const save = () => {
    if (!valid) return;
    if (existing) {
      update((s) => updateRoutine(s, existing.id, draft(), today));
      showToast(`${name} updated.`);
    } else {
      update((s) => addRoutine(s, draft()));
      showToast(`${name} added to your routine.`);
    }
    onClose();
  };

  const stop = () => {
    if (!existing) return;
    if (!window.confirm(`Stop tracking ${existing.name}? Its reminders stop and it leaves your daily list. Your history is kept, and you can restore it from Settings.`)) return;
    update((s) => stopRoutine(s, existing.id, today));
    showToast(`${existing.name} stopped. History kept.`);
    onClose();
  };

  const remove = () => {
    if (!existing) return;
    if (!window.confirm(`Delete ${existing.name} and all of its history and tips? This cannot be undone.`)) return;
    update((s) => deleteRoutine(s, existing.id));
    showToast(`${existing.name} deleted.`);
    onClose();
  };

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(today, state.profile.weekStartsOn), i));
  const tone = COLOR_TONES[form.color];
  const label = 'mb-2 block text-[13px] font-semibold text-muted';

  return (
    <Sheet open={routine !== null} onClose={onClose} title={existing ? `Edit ${existing.name}` : 'Add a routine'}>
      <label className={label} htmlFor="routine-name">Name</label>
      <input
        id="routine-name"
        className="field mb-4"
        placeholder="e.g. Vitamin B12"
        value={form.name}
        maxLength={30}
        autoComplete="off"
        onChange={(e) => set('name', e.target.value)}
      />

      <p className={label}>What is it?</p>
      <Segmented
        label="What is it?"
        value={form.kind}
        onChange={(v) => set('kind', v)}
        options={[{ value: 'supplement', label: 'A supplement' }, { value: 'activity', label: 'Something else' }]}
      />
      <p className="mb-4 mt-1.5 px-1 text-[12px] text-muted">
        {form.kind === 'supplement' ? 'Shown as “Mark as taken”.' : 'Shown as “Mark as done” — for things like stretching, a walk or a face mask.'}
      </p>

      <p className={label}>How often?</p>
      <Segmented
        label="How often?"
        value={form.freqType}
        onChange={(v) => set('freqType', v)}
        options={[{ value: 'daily', label: 'Daily' }, { value: 'interval', label: 'Every N days' }, { value: 'weekdays', label: 'Some days' }]}
      />
      {form.freqType === 'interval' && (
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-ivory px-4 py-2">
          <span className="text-[15px]">{describeFrequency(frequency)}</span>
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Fewer days" disabled={form.every <= 2} onClick={() => set('every', form.every - 1)} className="grid h-9 w-9 place-items-center rounded-full bg-beige/70 disabled:opacity-40"><Minus size={15} /></button>
            <span className="w-6 text-center text-[15px] font-semibold" aria-live="polite">{form.every}</span>
            <button type="button" aria-label="More days" disabled={form.every >= 14} onClick={() => set('every', form.every + 1)} className="grid h-9 w-9 place-items-center rounded-full bg-beige/70 disabled:opacity-40"><Plus size={15} /></button>
          </div>
        </div>
      )}
      {form.freqType === 'weekdays' && (
        <div className="mt-3 grid grid-cols-7 gap-1.5" role="group" aria-label="Days of the week">
          {weekDays.map((d) => {
            const dow = fromKey(d).getDay();
            const on = form.days.includes(dow);
            return (
              <button
                key={dow}
                type="button"
                aria-pressed={on}
                aria-label={formatWeekday(d, 'long')}
                onClick={() => set('days', on ? form.days.filter((x) => x !== dow) : [...form.days, dow])}
                className={`h-11 rounded-2xl text-[13px] font-semibold transition ${on ? 'bg-ink text-ivory' : 'bg-beige/70 text-muted'}`}
              >
                {formatWeekday(d, 'narrow')}
              </button>
            );
          })}
        </div>
      )}
      {form.freqType === 'weekdays' && !form.days.length && <p className="mt-1.5 px-1 text-[12px] text-rose-deep">Pick at least one day.</p>}

      {!started ? (
        <>
          <label className={`${label} mt-4`} htmlFor="routine-start">Starting</label>
          <input id="routine-start" type="date" className="field" value={form.start} onChange={(e) => set('start', e.target.value)} />
          {form.freqType === 'interval' && <p className="mt-1.5 px-1 text-[12px] text-muted">Counted from this day, so it’s always day 1.</p>}
        </>
      ) : frequencyChanged ? (
        <p className="mt-3 rounded-2xl bg-beige/60 p-3 text-[12px] leading-snug text-muted">The new frequency applies from today. Earlier days keep the schedule they had, so your history stays accurate.</p>
      ) : null}

      {scheduleValid && (
        <>
          <p className={`${label} mt-4`}>Next 7 days</p>
          <ol className="grid grid-cols-7 gap-1.5" aria-label="Preview of the next 7 days">
            {preview.map((d) => {
              const on = customInCycle(draftRoutine, d);
              return (
                <li key={d} className={`rounded-2xl py-2 text-center ${on ? `${tone.soft} ${tone.text}` : 'bg-beige/40 text-muted'}`}>
                  <p className="text-[10px] font-semibold uppercase">{formatWeekday(d, 'narrow')}</p>
                  <p className="font-display text-[15px] text-ink">{fromKey(d).getDate()}</p>
                  <p className="grid h-3 place-items-center">{on && <Check size={11} strokeWidth={3} />}</p>
                </li>
              );
            })}
          </ol>
          {previewFrom > today && <p className="mt-1.5 px-1 text-[12px] text-muted">Starts {formatShort(previewFrom)}.</p>}
        </>
      )}

      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-ivory px-4 py-2.5">
        <span className="flex-1 text-[15px]">Reminder</span>
        <input
          type="time"
          aria-label="Reminder time"
          value={form.time}
          disabled={!form.reminderOn}
          onChange={(e) => e.target.value && set('time', e.target.value)}
          className="rounded-lg bg-card px-2 py-1 text-[16px] disabled:opacity-50"
        />
        <Toggle label="Reminder" checked={form.reminderOn} onChange={(v) => set('reminderOn', v)} />
      </div>
      <p className="mt-1.5 px-1 text-[12px] text-muted">Routines with the same time share one notification.</p>

      <p className={`${label} mt-4`}>Icon</p>
      <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label="Icon">
        {ICON_NAMES.map((i) => {
          const Icon = ICONS[i];
          const on = form.icon === i;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={ICON_LABEL[i]}
              onClick={() => set('icon', i)}
              className={`grid aspect-square place-items-center rounded-2xl transition ${on ? `${tone.soft} ${tone.text} ring-2 ring-current` : 'bg-beige/50 text-muted'}`}
            >
              <Icon size={20} strokeWidth={1.6} />
            </button>
          );
        })}
      </div>

      <p className={`${label} mt-4`}>Colour</p>
      <div className="flex gap-3" role="radiogroup" aria-label="Colour">
        {COLOR_NAMES.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={form.color === c}
            aria-label={c}
            onClick={() => set('color', c)}
            className={`grid h-10 w-10 place-items-center rounded-full ${COLOR_TONES[c].bg} ${form.color === c ? 'ring-2 ring-ink ring-offset-2 ring-offset-card' : ''}`}
          >
            {form.color === c && <Check size={16} strokeWidth={3} className="text-white" />}
          </button>
        ))}
      </div>

      <label className={`${label} mt-4`} htmlFor="routine-note">Note <span className="font-normal">(optional)</span></label>
      <textarea
        id="routine-note"
        className="field min-h-[72px] resize-none"
        placeholder="e.g. Take with breakfast"
        maxLength={140}
        value={form.note}
        onChange={(e) => set('note', e.target.value)}
      />
      <p className="mt-1.5 px-1 text-[12px] text-muted">Shown on its card and in the reminder. Use your product’s directions for how much to take.</p>

      <button type="button" onClick={save} disabled={!valid} className="btn-primary mt-5 w-full">
        {existing ? 'Save changes' : 'Add routine'}
      </button>

      {existing && (
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={stop} className="btn-ghost flex-1"><Square size={15} /> Stop tracking</button>
          <button type="button" onClick={remove} className="btn flex-1 bg-rose-soft text-rose-deep"><Trash2 size={15} /> Delete</button>
        </div>
      )}
      <div className="h-4" />
    </Sheet>
  );
}
