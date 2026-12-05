import { ArrowRight, Lock } from 'lucide-react';
import { useState } from 'react';
import { ActivityBadge, Segmented } from '../components/ui';
import { finishOnboarding } from '../lib/actions';
import { DEFAULT_REMINDERS, META } from '../lib/content';
import { addDays, formatTime, formatWeekday, fromKey, isValidKey } from '../lib/dates';
import { BUILT_INS, type AlternatingId } from '../lib/types';
import { useStore } from '../state/store';

export function Onboarding() {
  const { state, update, today } = useStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(state.profile.name);
  const [start, setStart] = useState(today);
  const [first, setFirst] = useState<AlternatingId>('iron');
  const valid = isValidKey(start);

  const finish = () => {
    update((s) => finishOnboarding(s, name, start, first));
    window.scrollTo({ top: 0 });
  };

  return (
    <main className="safe-top safe-bottom mx-auto flex min-h-[100dvh] max-w-lg flex-col px-6">
      {step === 0 ? (
        <div key="welcome" className="flex flex-1 animate-fade-up flex-col justify-center py-10">
          <div className="relative mb-10 h-28 w-28">
            <span className="absolute left-0 top-0 h-[72px] w-[72px] rounded-full bg-sage/80 mix-blend-multiply" />
            <span className="absolute right-0 top-0 h-[72px] w-[72px] rounded-full bg-rose/80 mix-blend-multiply" />
            <span className="absolute bottom-0 left-1/2 h-[72px] w-[72px] -translate-x-1/2 rounded-full bg-lavender/80 mix-blend-multiply" />
          </div>
          <p className="eyebrow mb-3">Welcome to Ritual</p>
          <h1 className="text-[44px] font-normal leading-[1.02] tracking-tight">
            A calm space for your <span className="italic text-rose-deep">daily ritual.</span>
          </h1>
          <p className="mt-5 text-[16px] leading-relaxed text-muted">
            Iron and your red light mask on alternating days, with vitamin D and magnesium every day — gently remembered, beautifully kept.
          </p>
          <label className="mt-8 block">
            <span className="mb-2 block text-[13px] font-semibold text-muted">What should we call you?</span>
            <input className="field" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
          </label>
          <button type="button" onClick={() => setStep(1)} className="btn-primary mt-6 h-14 w-full text-[15px]">
            Begin <ArrowRight size={17} />
          </button>
          <p className="mt-5 flex items-center justify-center gap-1.5 text-[12px] text-muted"><Lock size={12} /> No account. Everything stays on this phone.</p>
        </div>
      ) : (
        <div key="schedule" className="flex flex-1 animate-fade-up flex-col py-10">
          <p className="eyebrow mb-3">Step 2 of 2</p>
          <h1 className="text-[34px] font-normal leading-tight tracking-tight">Set your rhythm</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">Iron and the red light mask alternate. Tell us where to begin and we’ll plan every day after it.</p>

          <label className="mt-7 block">
            <span className="mb-2 block text-[13px] font-semibold text-muted">Starting date</span>
            <input type="date" className="field" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <p className="mb-2 mt-5 text-[13px] font-semibold text-muted">The first day is…</p>
          <Segmented label="First day" value={first} onChange={setFirst} options={[{ value: 'iron', label: 'An iron day' }, { value: 'mask', label: 'A mask day' }]} />

          {valid && (
            <ol className="mt-5 grid grid-cols-6 gap-1.5" aria-label="Preview of your first six days">
              {Array.from({ length: 6 }, (_, i) => addDays(start, i)).map((d, i) => {
                const k = i % 2 === 0 ? first : first === 'iron' ? 'mask' : 'iron';
                return (
                  <li key={d} className={`rounded-2xl py-2.5 text-center ${k === 'mask' ? 'bg-rose-soft text-rose-deep' : 'bg-sage-soft text-sage-deep'}`}>
                    <p className="text-[10px] font-semibold uppercase">{formatWeekday(d, 'short')}</p>
                    <p className="font-display text-[16px] text-ink">{fromKey(d).getDate()}</p>
                    <p className="text-[9px] font-bold uppercase">{k === 'mask' ? 'Mask' : 'Iron'}</p>
                  </li>
                );
              })}
            </ol>
          )}

          <div className="card mt-6 divide-y divide-line/70">
            {BUILT_INS.map((a) => (
              <div key={a} className="flex items-center gap-3 px-4 py-3">
                <ActivityBadge activity={a} size="sm" />
                <span className="flex-1 text-[14px] font-semibold">{META[a].name}</span>
                <span className="text-[13px] text-muted">{META[a].cadence} · {formatTime(DEFAULT_REMINDERS[a])}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[12px] text-muted">Suggested reminder times — you can change them any time. You can also add more routines, like B12, later in Settings.</p>

          <div className="mt-auto flex gap-3 pt-8">
            <button type="button" onClick={() => setStep(0)} className="btn-ghost h-14 px-6">Back</button>
            <button type="button" onClick={finish} disabled={!valid} className="btn-primary h-14 flex-1 text-[15px]">Start my ritual</button>
          </div>
        </div>
      )}
    </main>
  );
}
