import { registerPlugin } from '@capacitor/core';
import { ArrowLeftRight, BellRing, Check, ChevronRight, Music, CalendarCog, Download, Pencil, PlusCircle, RotateCcw, FileSpreadsheet, Lock, Minus, Plus, Share, Smartphone, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { RoutineEditor } from '../components/RoutineEditor';
import { ActivityBadge, PageHeader, Row, Segmented, Sheet, Toggle } from '../components/ui';
import { deleteRoutine, rescheduleAlternation, restoreRoutine, setPaused, setReminder, setSound, swapToday } from '../lib/actions';
import { parseBackup, saveFile, toBackupJson, toHistoryCsv } from '../lib/backup';
import { DISCLAIMER, previewUrl, REMINDER_TONES } from '../lib/content';
import { configOf, currentIds, metaOf } from '../lib/routines';
import { addDays, formatLong, formatShort, formatWeekday, fromKey, isValidKey, minKey, type DateKey } from '../lib/dates';
import { isIOS, isNative, isStandalone, requestPermission } from '../lib/notify';
import { alternatingFor, alternationStart, customStart, isPaused } from '../lib/schedule';
import { defaultState } from '../lib/storage';
import { dayKind } from '../lib/summary';
import { isBuiltIn, type ActivityId, type AlternatingId, type ToneId } from '../lib/types';
import { useStore } from '../state/store';
import { needsInstallFirst, usePermission } from './useNotificationPrompt';

function Section({ title, children, note }: { title: string; children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <section className="mb-7">
      <h2 className="eyebrow mb-2 px-2">{title}</h2>
      <div className="card divide-y divide-line/70 overflow-hidden">{children}</div>
      {note && <div className="mt-2 px-2 text-[12px] leading-snug text-muted">{note}</div>}
    </section>
  );
}

export function Settings() {
  const { state, update, replace, today, showToast } = useStore();
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [editing, setEditing] = useState<ActivityId | 'new' | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const start = alternationStart(state);
  const stopped = state.customRoutines.filter((r) => r.end !== null);
  const kind = dayKind(state, today);

  const exportBackup = () => saveFile(`ritual-backup-${today}.json`, toBackupJson(state), 'application/json').catch(() => showToast('Export failed. Please try again.'));
  const exportCsv = () => saveFile(`ritual-history-${today}.csv`, toHistoryCsv(state, today), 'text/csv').catch(() => showToast('Export failed. Please try again.'));

  const restore = async (file: File) => {
    try {
      const next = parseBackup(await file.text());
      if (!window.confirm('Replace everything in the app with this backup? Your current data will be overwritten.')) return;
      replace(next);
      showToast('Backup restored.');
    } catch (err) {
      showToast((err as Error).message || 'That backup couldn’t be restored.');
    }
  };

  const erase = () => {
    if (!window.confirm('Erase all routines, history and check-ins from this phone? This cannot be undone. Consider exporting a backup first.')) return;
    replace(defaultState());
    window.location.hash = '#/today';
  };

  return (
    <div>
      <PageHeader eyebrow="Settings" title="Your routine" />

      <Section title="Profile">
        <Row>
          <label htmlFor="name" className="text-[15px]">Name</label>
          <input
            id="name"
            className="w-40 rounded-xl bg-transparent text-right text-[16px] text-muted focus:text-ink focus:outline-none"
            value={state.profile.name}
            maxLength={40}
            onChange={(e) => update((s) => ({ ...s, profile: { ...s.profile, name: e.target.value } }))}
            onBlur={(e) => !e.target.value.trim() && update((s) => ({ ...s, profile: { ...s.profile, name: 'Friend' } }))}
          />
        </Row>
        <div className="px-5 py-3">
          <p className="mb-2 text-[15px]">Week starts on</p>
          <Segmented
            label="Week starts on"
            value={state.profile.weekStartsOn}
            onChange={(v) => update((s) => ({ ...s, profile: { ...s.profile, weekStartsOn: v } }))}
            options={[{ value: 6 as const, label: 'Saturday' }, { value: 0 as const, label: 'Sunday' }, { value: 1 as const, label: 'Monday' }]}
          />
        </div>
      </Section>

      <Section
        title="Iron & mask schedule"
        note="Changes never rewrite what you logged. A missed day never shifts the alternation — only you can change it here."
      >
        <Row>
          <span className="text-[15px]">Started</span>
          <span className="text-[15px] text-muted">{start ? formatLong(start) : '—'}</span>
        </Row>
        <Row>
          <span className="text-[15px]">Today is</span>
          <span className={`text-[15px] font-semibold ${kind === 'mask' ? 'text-rose-deep' : 'text-sage-deep'}`}>{kind === 'mask' ? 'a mask day' : kind === 'iron' ? 'an iron day' : '—'}</span>
        </Row>
        <button
          type="button"
          className="flex w-full items-center gap-3 px-5 py-4 text-left text-[15px] font-semibold text-lavender-deep"
          onClick={() => {
            if (!kind) return;
            if (!window.confirm(`Make today ${kind === 'iron' ? 'a mask day' : 'an iron day'}? Every day after today flips too.`)) return;
            update((s) => swapToday(s, today));
            showToast(`Today is now ${kind === 'iron' ? 'a mask day' : 'an iron day'}.`);
          }}
        >
          <ArrowLeftRight size={17} /> Swap iron and mask from today
        </button>
        <button type="button" className="flex w-full items-center gap-3 px-5 py-4 text-left text-[15px] font-semibold text-lavender-deep" onClick={() => setScheduleOpen(true)}>
          <CalendarCog size={17} /> Change start date or first day
        </button>
      </Section>

      <Section title="Routines & reminders" note="Pausing hides a routine from today onward without changing the iron/mask alternation. Add anything else you’d like to track — B12, omega-3, a walk — with “Add a routine”. Reminder times use this phone’s local time.">
        {currentIds(state, today).filter((a) => !stopped.some((r) => r.id === a)).map((a) => {
          const r = configOf(state, a);
          const meta = metaOf(state, a);
          const custom = !isBuiltIn(a);
          const notStarted = custom && customStart(state.customRoutines.find((c) => c.id === a)!) > today;
          const paused = isPaused(today, r.pauses);
          return (
            <div key={a} className="px-5 py-4">
              <div className="flex items-center gap-3">
                <ActivityBadge activity={a} size="sm" muted={paused} />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[15px] font-semibold leading-tight">{meta.name}</p>
                  <p className="text-[12px] text-muted">
                    {paused ? 'Paused' : meta.cadence}
                    {notStarted && ` · starts ${formatShort(customStart(state.customRoutines.find((c) => c.id === a)!))}`}
                  </p>
                </div>
                {custom && (
                  <button type="button" onClick={() => setEditing(a)} aria-label={`Edit ${meta.name}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-beige/70 text-muted">
                    <Pencil size={15} />
                  </button>
                )}
                <Toggle
                  label={`${meta.name} active`}
                  checked={!paused}
                  onChange={(on) => {
                    update((s) => setPaused(s, a, !on, today));
                    showToast(on ? `${meta.name} resumed.` : `${meta.name} paused from today.`);
                  }}
                />
              </div>
              <div className={`mt-3 flex items-center gap-3 rounded-2xl bg-ivory px-3 py-2 ${paused ? 'opacity-50' : ''}`}>
                <BellRing size={15} className="text-muted" />
                <span className="flex-1 text-[14px]">Reminder</span>
                <input
                  type="time"
                  aria-label={`${meta.name} reminder time`}
                  value={r.reminder.time}
                  disabled={!r.reminder.enabled || paused}
                  onChange={(e) => e.target.value && update((s) => setReminder(s, a, { time: e.target.value }))}
                  className="rounded-lg bg-card px-2 py-1 text-[16px] disabled:opacity-50"
                />
                <Toggle label={`${meta.name} reminder`} checked={r.reminder.enabled} disabled={paused} onChange={(v) => update((s) => setReminder(s, a, { enabled: v }))} />
              </div>
            </div>
          );
        })}
        <button type="button" onClick={() => setEditing('new')} className="flex w-full items-center gap-3 px-5 py-4 text-left text-[15px] font-semibold text-lavender-deep">
          <PlusCircle size={17} /> Add a routine
        </button>
      </Section>

      {stopped.length > 0 && (
        <Section title="Stopped routines" note="Stopped routines keep their history in Calendar and Insights. Restore one to start tracking it again from today.">
          {stopped.map((r) => (
            <div key={r.id} className="flex items-center gap-3 px-5 py-3.5">
              <ActivityBadge activity={r.id} size="sm" muted />
              <div className="min-w-0 flex-1">
                <p className="break-words text-[15px] font-semibold leading-tight">{r.name}</p>
                <p className="text-[12px] text-muted">Last tracked {r.end && r.end >= customStart(r) ? formatShort(r.end) : '— never started'}</p>
              </div>
              <button
                type="button"
                className="btn-ghost !min-h-[36px] !px-3 text-[13px]"
                onClick={() => { update((s) => restoreRoutine(s, r.id, today)); showToast(`${r.name} is back on your routine.`); }}
              >
                <RotateCcw size={14} /> Restore
              </button>
              <button
                type="button"
                aria-label={`Delete ${r.name}`}
                className="grid h-9 w-9 place-items-center rounded-full bg-rose-soft text-rose-deep"
                onClick={() => {
                  if (!window.confirm(`Delete ${r.name} and all of its history and tips? This cannot be undone.`)) return;
                  update((s) => deleteRoutine(s, r.id));
                  showToast(`${r.name} deleted.`);
                }}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </Section>
      )}


      <Section title="Red light mask" note="Use the session length your device’s manufacturer recommends.">
        <Row>
          <span className="text-[15px]">Session length</span>
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Shorter" className="grid h-9 w-9 place-items-center rounded-full bg-beige/70" onClick={() => update((s) => ({ ...s, mask: { sessionMinutes: Math.max(1, s.mask.sessionMinutes - 1) } }))}><Minus size={15} /></button>
            <span className="w-14 text-center text-[15px] font-semibold" aria-live="polite">{state.mask.sessionMinutes} min</span>
            <button type="button" aria-label="Longer" className="grid h-9 w-9 place-items-center rounded-full bg-beige/70" onClick={() => update((s) => ({ ...s, mask: { sessionMinutes: Math.min(60, s.mask.sessionMinutes + 1) } }))}><Plus size={15} /></button>
          </div>
        </Row>
      </Section>

      <NotificationSettings />

      <Section title="Data & privacy" note={<span className="flex gap-1.5"><Lock size={12} className="mt-0.5 shrink-0" />Everything is stored only on this phone. No account, no servers, nothing is sent anywhere. Export a backup now and then so you never lose your history.</span>}>
        <button type="button" onClick={exportBackup} className="flex w-full items-center gap-3 px-5 py-4 text-left text-[15px]"><Download size={17} className="text-muted" /> Export full backup</button>
        <button type="button" onClick={exportCsv} className="flex w-full items-center gap-3 px-5 py-4 text-left text-[15px]"><FileSpreadsheet size={17} className="text-muted" /> Export history (spreadsheet)</button>
        <button type="button" onClick={() => fileInput.current?.click()} className="flex w-full items-center gap-3 px-5 py-4 text-left text-[15px]"><Upload size={17} className="text-muted" /> Restore from backup</button>
        <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) restore(f); e.target.value = ''; }} />
        <button type="button" onClick={erase} className="flex w-full items-center gap-3 px-5 py-4 text-left text-[15px] text-rose-deep"><Trash2 size={17} /> Erase all data</button>
      </Section>

      <p className="px-2 pb-4 text-[12px] leading-snug text-muted">{DISCLAIMER}</p>
      <p className="px-2 pb-6 text-center text-[11px] text-muted/70">Ritual · made with love for {state.profile.name}</p>

      <ScheduleSheet open={scheduleOpen} onClose={() => setScheduleOpen(false)} />
      <RoutineEditor routine={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function ScheduleSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, update, today, showToast } = useStore();
  const [date, setDate] = useState<DateKey>(today);
  const [first, setFirst] = useState<AlternatingId>(() => alternatingFor(today, state.schedule.segments) ?? 'iron');
  const [mode, setMode] = useState<'forward' | 'all'>('forward');
  const valid = isValidKey(date);
  const preview = valid ? Array.from({ length: 6 }, (_, i) => addDays(date, i)) : [];

  const apply = () => {
    if (!valid) return;
    // "forward": rewrite from the chosen date (or today, if that's earlier) on; "all": restart the routine on that date.
    update((s) => rescheduleAlternation(s, date, first, mode, mode === 'forward' ? minKey(date, today) : today));
    showToast('Schedule updated.');
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Change schedule">
      <label className="mb-2 block text-[13px] font-semibold text-muted" htmlFor="sched-date">Date</label>
      <input id="sched-date" type="date" className="field mb-4" value={date} onChange={(e) => setDate(e.target.value)} />
      <p className="mb-2 text-[13px] font-semibold text-muted">This date is…</p>
      <Segmented label="This date is" value={first} onChange={setFirst} options={[{ value: 'iron', label: 'An iron day' }, { value: 'mask', label: 'A mask day' }]} />
      <p className="mb-2 mt-4 text-[13px] font-semibold text-muted">Apply</p>
      <Segmented label="Apply" value={mode} onChange={setMode} options={[{ value: 'forward', label: 'From this date on' }, { value: 'all', label: 'Restart routine here' }]} />
      <p className="mt-2 text-[12px] leading-snug text-muted">
        {mode === 'forward'
          ? 'Days before this date keep the schedule they had.'
          : 'Your routine will start on this date. Days before it won’t be scheduled (your logs are kept).'}
      </p>
      {valid && (
        <ol className="mt-4 grid grid-cols-6 gap-1.5">
          {preview.map((d, i) => {
            const k = i % 2 === 0 ? first : first === 'iron' ? 'mask' : 'iron';
            return (
              <li key={d} className={`rounded-2xl py-2 text-center ${k === 'mask' ? 'bg-rose-soft text-rose-deep' : 'bg-sage-soft text-sage-deep'}`}>
                <p className="text-[10px] font-semibold uppercase">{formatWeekday(d, 'short')}</p>
                <p className="font-display text-[15px] text-ink">{fromKey(d).getDate()}</p>
                <p className="text-[9px] font-bold uppercase">{k === 'mask' ? 'Mask' : 'Iron'}</p>
              </li>
            );
          })}
        </ol>
      )}
      <p className="mt-2 text-[12px] text-muted">{valid ? `Preview from ${formatShort(date)}. Magnesium and vitamin D stay daily.` : 'Pick a valid date.'}</p>
      <button type="button" onClick={apply} disabled={!valid} className="btn-primary mb-2 mt-5 w-full">Save schedule</button>
    </Sheet>
  );
}

/** iOS's own audio player (see TonePlayerPlugin in AppDelegate.swift). */
const TonePlayer = registerPlugin<{ play(o: { name: string }): Promise<void> }>('TonePlayer');

/** Plays a tone once inside the app, so she can hear it before choosing. */
function preview(id: ToneId) {
  const url = previewUrl(id);
  if (!url) return;
  if (isNative()) {
    TonePlayer.play({ name: url.slice(1) }).catch(() => undefined);
    return;
  }
  try {
    new Audio(url).play().catch(() => undefined);
  } catch {
    /* a preview is a nice-to-have */
  }
}

function SoundSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, update } = useStore();
  const choose = (id: ToneId) => {
    update((s) => setSound(s, id));
    preview(id);
  };
  return (
    <Sheet open={open} onClose={onClose} title="Reminder sound">
      <p className="-mt-2 mb-4 text-[13px] leading-snug text-muted">Tap a sound to hear it. Your choice is used for every reminder.</p>
      <div role="radiogroup" aria-label="Reminder sound" className="card divide-y divide-line/70 overflow-hidden">
        {REMINDER_TONES.map((t) => {
          const on = state.sound === t.id;
          return (
            <button key={t.id} type="button" role="radio" aria-checked={on} onClick={() => choose(t.id)} className="flex w-full items-center gap-3 px-5 py-3.5 text-left">
              <span className="flex-1">
                <span className="block text-[15px] font-semibold">{t.label}</span>
                <span className="block text-[12px] text-muted">{t.description}</span>
              </span>
              <span className={`grid h-6 w-6 place-items-center rounded-full ${on ? 'bg-lavender-deep text-card' : 'border border-line'}`}>{on && <Check size={14} strokeWidth={3} />}</span>
            </button>
          );
        })}
      </div>
      <button type="button" onClick={onClose} className="btn-primary mb-2 mt-5 w-full">Done</button>
    </Sheet>
  );
}

function NotificationSettings() {
  const { state, showToast } = useStore();
  const [perm, setPerm] = usePermission();
  const [soundOpen, setSoundOpen] = useState(false);
  const toneLabel = REMINDER_TONES.find((t) => t.id === state.sound)?.label ?? 'Chime';
  const native = isNative();
  const installFirst = needsInstallFirst();

  const enable = async () => {
    const p = await requestPermission();
    setPerm(p);
    showToast(p === 'granted' ? 'Reminders are on.' : 'Permission wasn’t granted. You can allow it in your phone’s Settings.');
  };

  const status =
    perm === 'granted' ? 'Allowed' : perm === 'denied' ? 'Blocked' : perm === 'unsupported' ? 'Not available here' : 'Not asked yet';

  return (
    <Section
      title="Notifications"
      note={
        native ? (
          'Reminders for the next two weeks are handed to iOS in advance, so they arrive even when the app is closed. Opening the app now and then keeps them topped up.'
        ) : (
          <div className="space-y-2">
            <p>
              <b>How reminders work in the web version:</b> browsers can only show a reminder while the app is open or running in the background.
              If the app is fully closed at reminder time, the reminder can’t be sent — instead, anything still waiting appears at the top of
              <i> Today</i> the next time you open it. Logged items never trigger a reminder, and each reminder is only shown once.
            </p>
            <p>For reminders that always arrive on time, install Ritual as the iPhone app version (see the README), which uses the phone’s own scheduled notifications.</p>
          </div>
        )
      }
    >
      <Row>
        <span className="text-[15px]">Permission</span>
        <span className={`text-[15px] ${perm === 'granted' ? 'text-sage-deep' : 'text-muted'}`}>{status}</span>
      </Row>
      {installFirst && (
        <div className="flex gap-3 px-5 py-4 text-[14px] leading-snug">
          <Smartphone size={18} className="mt-0.5 shrink-0 text-lavender-deep" />
          <p>
            On iPhone, notifications need the app on your Home Screen first: tap <Share size={13} className="inline" /> <b>Share</b> in Safari, then
            <b> Add to Home Screen</b>, and open Ritual from there.
          </p>
        </div>
      )}
      {perm === 'default' && !installFirst && (
        <div className="px-5 py-4">
          <p className="mb-3 text-[14px] leading-snug text-muted">
            Ritual will ask your phone for permission to send notifications. They’re only used for your reminders — one gentle message at each time you set,
            listing exactly what’s scheduled that day.
          </p>
          <button type="button" onClick={enable} className="btn-primary w-full"><BellRing size={16} /> Allow reminders</button>
        </div>
      )}
      {perm === 'denied' && (
        <p className="px-5 py-4 text-[14px] leading-snug text-muted">
          Notifications are blocked. To turn them on, open your phone’s Settings → {native ? 'Ritual' : isIOS() && isStandalone() ? 'Notifications → Ritual' : 'your browser’s site settings'} and allow notifications.
        </p>
      )}
      {(native || import.meta.env.DEV) && (
        <button type="button" onClick={() => setSoundOpen(true)} className="flex w-full items-center gap-3 px-5 py-4 text-left">
          <Music size={17} className="text-lavender-deep" />
          <span className="flex-1 text-[15px]">Reminder sound</span>
          <span className="text-[15px] text-muted">{toneLabel}</span>
          <ChevronRight size={16} className="text-muted" />
        </button>
      )}
      <SoundSheet open={soundOpen} onClose={() => setSoundOpen(false)} />
    </Section>
  );
}
