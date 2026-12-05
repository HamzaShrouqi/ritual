import { Check, Eye, EyeOff, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ActivityBadge, PageHeader, Sheet } from '../components/ui';
import { addTip, deleteTip, updateTip } from '../lib/actions';
import { DEFAULT_TIPS, DISCLAIMER, GENERAL_LABEL } from '../lib/content';
import { allIds, metaOf, toneOf } from '../lib/routines';
import type { AppState } from '../lib/types';
import type { Tip } from '../lib/types';
import { useStore } from '../state/store';

type Filter = Tip['category'] | 'all';

/** Tip categories: every routine still tracked (or with tips of its own), then "general". */
function categoriesOf(state: AppState): string[] {
  const ids = allIds(state).filter((a) => {
    const r = state.customRoutines.find((c) => c.id === a);
    return !r || r.end === null || state.tips.some((t) => t.category === a);
  });
  return [...ids, 'general'];
}

const labelOf = (state: AppState, c: string) => (c === 'general' ? GENERAL_LABEL : metaOf(state, c).name);

export function Tips() {
  const { state, update, showToast } = useStore();
  const [filter, setFilter] = useState<Filter>('all');
  const [showHidden, setShowHidden] = useState(false);
  const [editing, setEditing] = useState<Tip | 'new' | null>(null);

  const visible = state.tips.filter((t) => (filter === 'all' || t.category === filter) && (showHidden || !t.hidden));
  const unread = state.tips.filter((t) => !t.read && !t.hidden).length;
  const hiddenCount = state.tips.filter((t) => t.hidden).length;

  return (
    <div>
      <PageHeader
        eyebrow={unread ? `${unread} unread` : 'All caught up'}
        title="Gentle guidance"
        right={
          <button type="button" onClick={() => setEditing('new')} className="grid h-11 w-11 place-items-center rounded-full bg-ink text-ivory" aria-label="Add your own tip">
            <Plus size={20} />
          </button>
        }
      />

      <p className="mb-4 flex gap-2 rounded-3xl bg-beige/60 p-4 text-[13px] leading-snug text-ink/80">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-sage-deep" /> {DISCLAIMER}
      </p>

      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="tablist" aria-label="Filter tips">
        {(['all', ...categoriesOf(state)] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-semibold transition ${filter === f ? 'bg-ink text-ivory' : 'bg-card text-muted shadow-soft'}`}
          >
            {f === 'all' ? 'All' : labelOf(state, f)}
          </button>
        ))}
      </div>

      <ul className="space-y-3">
        {visible.map((t) => (
          <li key={t.id} className={`card p-4 transition ${t.hidden ? 'opacity-50' : ''}`}>
            <div className="flex gap-3">
              {t.category === 'general' ? (
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-2xl bg-beige text-muted"><ShieldCheck size={15} /></span>
              ) : (
                <ActivityBadge activity={t.category} size="sm" />
              )}
              <div className="flex-1">
                <p className={`text-[11px] font-semibold uppercase tracking-wider ${t.category === 'general' ? 'text-muted' : toneOf(state, t.category).text}`}>
                  {labelOf(state, t.category)}{t.custom ? ' · Your tip' : ''}
                </p>
                <p className="mt-1 text-[14px] leading-relaxed">{t.text}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1.5 pl-11">
              <button
                type="button"
                onClick={() => update((s) => updateTip(s, t.id, { read: !t.read }))}
                aria-pressed={!!t.read}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition ${t.read ? 'bg-sage-soft text-sage-deep' : 'bg-beige/70 text-ink'}`}
              >
                <Check size={14} /> {t.read ? 'Read' : 'Mark as read'}
              </button>
              <span className="flex-1" />
              <button type="button" onClick={() => setEditing(t)} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-beige/60" aria-label="Edit tip"><Pencil size={15} /></button>
              <button
                type="button"
                onClick={() => update((s) => updateTip(s, t.id, { hidden: !t.hidden }))}
                className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-beige/60"
                aria-label={t.hidden ? 'Show tip again' : 'Hide tip'}
              >
                {t.hidden ? <Eye size={15} /> : <EyeOff size={15} />}
              </button>
              {t.custom && (
                <button
                  type="button"
                  onClick={() => {
                    const before = state;
                    update((s) => deleteTip(s, t.id));
                    showToast('Tip deleted', { label: 'Undo', run: () => update(() => before) });
                  }}
                  className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-beige/60"
                  aria-label="Delete tip"
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {hiddenCount > 0 && (
        <button type="button" onClick={() => setShowHidden((v) => !v)} className="mx-auto mt-5 block text-[13px] font-semibold text-lavender-deep">
          {showHidden ? 'Hide hidden tips' : `Show ${hiddenCount} hidden tip${hiddenCount > 1 ? 's' : ''}`}
        </button>
      )}

      <TipEditor tip={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function TipEditor({ tip, onClose }: { tip: Tip | 'new' | null; onClose: () => void }) {
  const { state, update } = useStore();
  const isNew = tip === 'new';
  const [text, setText] = useState('');
  const [category, setCategory] = useState<Tip['category']>('iron');
  const [lastTip, setLastTip] = useState<typeof tip>(null);
  if (tip !== lastTip) {
    setLastTip(tip);
    setText(tip && tip !== 'new' ? tip.text : '');
    setCategory(tip && tip !== 'new' ? tip.category : 'iron');
  }
  const original = tip && tip !== 'new' && !tip.custom ? DEFAULT_TIPS.find((d) => d.id === tip.id) : undefined;

  const save = () => {
    if (!text.trim()) return;
    if (isNew) update((s) => addTip(s, category, text));
    else if (tip) update((s) => updateTip(s, tip.id, { text: text.trim(), category }));
    onClose();
  };

  return (
    <Sheet open={tip !== null} onClose={onClose} title={isNew ? 'Add your own tip' : 'Edit tip'}>
      <label className="mb-2 block text-[13px] font-semibold text-muted" htmlFor="tip-cat">Routine</label>
      <select id="tip-cat" className="field mb-4" value={category} onChange={(e) => setCategory(e.target.value as Tip['category'])}>
        {categoriesOf(state).map((c) => <option key={c} value={c}>{labelOf(state, c)}</option>)}
      </select>
      <label className="mb-2 block text-[13px] font-semibold text-muted" htmlFor="tip-text">Tip</label>
      <textarea id="tip-text" rows={4} maxLength={300} className="field resize-none" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Ask the pharmacist about my new antibiotic and iron." />
      {original && original.text !== text && (
        <button type="button" onClick={() => setText(original.text)} className="mt-2 text-[13px] font-semibold text-lavender-deep">Restore original wording</button>
      )}
      <button type="button" onClick={save} disabled={!text.trim()} className="btn-primary mb-2 mt-5 w-full">Save tip</button>
    </Sheet>
  );
}
