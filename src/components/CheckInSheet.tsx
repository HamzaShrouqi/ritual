import { Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { saveCheckIn } from '../lib/actions';
import { formatLong, type DateKey } from '../lib/dates';
import type { CheckIn } from '../lib/types';
import { useStore } from '../state/store';
import { Sheet } from './ui';

type Field = 'feeling' | 'energy' | 'mood' | 'sleep';
export const CHECKIN_FIELDS: { key: Field; label: string; words: string[] }[] = [
  { key: 'feeling', label: 'How are you feeling?', words: ['Unwell', 'Meh', 'Okay', 'Good', 'Wonderful'] },
  { key: 'energy', label: 'Energy', words: ['Drained', 'Low', 'Steady', 'Good', 'Glowing'] },
  { key: 'mood', label: 'Mood', words: ['Heavy', 'Low', 'Calm', 'Bright', 'Joyful'] },
  { key: 'sleep', label: 'Sleep quality', words: ['Restless', 'Light', 'Fair', 'Good', 'Deep'] },
];

export function CheckInSheet({ open, onClose, date }: { open: boolean; onClose: () => void; date: DateKey }) {
  const { state, update, showToast } = useStore();
  const [draft, setDraft] = useState<Omit<CheckIn, 'updatedAt'>>({});
  useEffect(() => {
    if (open) setDraft({ ...(state.checkIns[date] ?? {}) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, date]);

  const save = () => {
    update((s) => saveCheckIn(s, date, draft));
    showToast('Check-in saved. Thank you for checking in with yourself.');
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Daily check-in">
      <p className="-mt-2 mb-5 flex items-center gap-1.5 text-[13px] text-muted">
        <Lock size={13} /> {formatLong(date)} · Optional, and stays only on this phone.
      </p>
      <div className="space-y-5">
        {CHECKIN_FIELDS.map((f) => (
          <fieldset key={f.key}>
            <legend className="mb-2 text-[15px] font-semibold">{f.label}</legend>
            <div className="grid grid-cols-5 gap-1.5">
              {f.words.map((w, i) => {
                const v = i + 1;
                const on = draft[f.key] === v;
                return (
                  <button
                    key={w}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setDraft((d) => ({ ...d, [f.key]: on ? undefined : v }))}
                    className={`flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-semibold transition ${
                      on ? 'bg-lavender-soft text-lavender-deep ring-1 ring-lavender' : 'bg-ivory text-muted'
                    }`}
                  >
                    <span className={`block rounded-full bg-current transition-all ${on ? 'opacity-90' : 'opacity-30'}`} style={{ width: 6 + i * 2.5, height: 6 + i * 2.5 }} />
                    {w}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
        <label className="block">
          <span className="mb-2 block text-[15px] font-semibold">A note for yourself</span>
          <textarea
            rows={3}
            maxLength={500}
            className="field resize-none"
            placeholder="Anything you’d like to remember about today…"
            value={draft.note ?? ''}
            onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
          />
        </label>
      </div>
      <button type="button" onClick={save} className="btn-primary mb-2 mt-6 w-full">Save check-in</button>
    </Sheet>
  );
}
