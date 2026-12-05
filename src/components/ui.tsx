import { X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Apple, Droplet, Dumbbell, Flower2, GlassWater, Heart, Leaf, Moon, Pill, Sparkles, Sun, Tablets, type LucideIcon } from 'lucide-react';
import { lookOf, toneOf } from '../lib/routines';
import type { ActivityId, IconName } from '../lib/types';
import { useStore } from '../state/store';

export const ICONS: Record<IconName, LucideIcon> = {
  pill: Pill,
  tablets: Tablets,
  droplet: Droplet,
  leaf: Leaf,
  heart: Heart,
  sun: Sun,
  moon: Moon,
  sparkles: Sparkles,
  flower: Flower2,
  dumbbell: Dumbbell,
  glass: GlassWater,
  apple: Apple,
};

/** The soft coloured badge that represents each routine everywhere in the app. */
export function ActivityBadge({ activity, size = 'md', muted = false }: { activity: ActivityId; size?: 'sm' | 'md' | 'lg'; muted?: boolean }) {
  const { state } = useStore();
  const Icon = ICONS[lookOf(state, activity).icon];
  const box = { sm: 'h-8 w-8', md: 'h-12 w-12', lg: 'h-14 w-14' }[size];
  const icon = { sm: 15, md: 21, lg: 24 }[size];
  const t = toneOf(state, activity);
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center rounded-2xl ${box} ${muted ? 'bg-beige/70 text-muted' : `${t.soft} ${t.text}`}`} aria-hidden>
      <Icon size={icon} strokeWidth={1.6} />
    </span>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 disabled:opacity-40 ${checked ? 'bg-sage-deep' : 'bg-line'}`}
    >
      <span className={`absolute left-0 top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform duration-200 ${checked ? 'translate-x-[22px]' : 'translate-x-[2px]'}`} />
    </button>
  );
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-beige/70 p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-[36px] flex-1 rounded-full px-3 text-[13px] font-semibold transition ${value === o.value ? 'bg-card text-ink shadow-soft' : 'text-muted'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** iOS-style bottom sheet. Closes on backdrop tap or Escape, and traps focus loosely. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  // Rendered at the end of <body> so page animations can't trap it under the tab bar.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 animate-fade-in bg-ink/25 backdrop-blur-[2px]" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className="safe-bottom relative max-h-[88dvh] w-full max-w-lg animate-sheet-up overflow-y-auto rounded-t-4xl bg-card px-5 pt-3 shadow-lift outline-none sm:rounded-4xl sm:pb-6"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line sm:hidden" />
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={id} className="text-[22px] font-medium leading-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-beige/70 text-muted">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function PageHeader({ eyebrow, title, right }: { eyebrow?: string; title: string; right?: ReactNode }) {
  return (
    <header className="mb-6 flex items-end justify-between gap-4 pt-2">
      <div>
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 className="text-[34px] font-normal leading-[1.05] tracking-tight">{title}</h1>
      </div>
      {right}
    </header>
  );
}

export function Row({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`flex min-h-[56px] items-center justify-between gap-4 px-5 py-3 ${className}`}>{children}</div>;
}

/** Circular progress ring used for today's progress and the consistency score. */
export function Ring({ value, size = 64, stroke = 6, color = 'rgb(var(--sage-deep))', children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--line))" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: 'stroke-dashoffset 700ms cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}
