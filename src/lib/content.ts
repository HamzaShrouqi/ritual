import type { ActivityId, BuiltInId, ColorName, Tip, ToneId } from './types';

export interface ActivityMeta {
  id: ActivityId;
  name: string;
  short: string; // compact label for charts and calendar
  verb: string; // button label
  doneLabel: string;
  noun: string; // "dose" / "session"
  cadence: string;
}

export const META: Record<BuiltInId, ActivityMeta> = {
  iron: { id: 'iron', name: 'Iron', short: 'Iron', verb: 'Mark as taken', doneLabel: 'Taken', noun: 'dose', cadence: 'Every other day' },
  mask: { id: 'mask', name: 'Red Light Mask', short: 'Mask', verb: 'Mark as done', doneLabel: 'Done', noun: 'session', cadence: 'Every other day' },
  vitaminD: { id: 'vitaminD', name: 'Vitamin D', short: 'Vit D', verb: 'Mark as taken', doneLabel: 'Taken', noun: 'dose', cadence: 'Every day' },
  magnesium: { id: 'magnesium', name: 'Magnesium', short: 'Mag', verb: 'Mark as taken', doneLabel: 'Taken', noun: 'dose', cadence: 'Every night' },
};

export interface Tone {
  bg: string;
  soft: string;
  text: string;
  ring: string;
  dot: string;
  fill: string;
  border: string;
}

/** Tailwind class sets per colour (kept literal so Tailwind can see them). */
export const COLOR_TONES: Record<ColorName, Tone> = {
  sage: { bg: 'bg-sage', soft: 'bg-sage-soft', text: 'text-sage-deep', ring: 'ring-sage/40', dot: 'bg-sage-deep', fill: 'rgb(var(--sage-deep))', border: 'border-sage/50' },
  rose: { bg: 'bg-rose', soft: 'bg-rose-soft', text: 'text-rose-deep', ring: 'ring-rose/40', dot: 'bg-rose-deep', fill: 'rgb(var(--rose-deep))', border: 'border-rose/50' },
  honey: { bg: 'bg-honey', soft: 'bg-honey-soft', text: 'text-honey-deep', ring: 'ring-honey/40', dot: 'bg-honey-deep', fill: 'rgb(var(--honey-deep))', border: 'border-honey/50' },
  lavender: { bg: 'bg-lavender', soft: 'bg-lavender-soft', text: 'text-lavender-deep', ring: 'ring-lavender/40', dot: 'bg-lavender-deep', fill: 'rgb(var(--lavender-deep))', border: 'border-lavender/50' },
  sky: { bg: 'bg-sky', soft: 'bg-sky-soft', text: 'text-sky-deep', ring: 'ring-sky/40', dot: 'bg-sky-deep', fill: 'rgb(var(--sky-deep))', border: 'border-sky/50' },
  clay: { bg: 'bg-clay', soft: 'bg-clay-soft', text: 'text-clay-deep', ring: 'ring-clay/40', dot: 'bg-clay-deep', fill: 'rgb(var(--clay-deep))', border: 'border-clay/50' },
};

/** Suggested reminder times (24h, local). Iron → magnesium keeps a 2-hour gap. */
export const DEFAULT_REMINDERS: Record<BuiltInId, string> = {
  iron: '21:00',
  mask: '21:00',
  vitaminD: '21:00',
  magnesium: '23:00',
};

/** Reminder sounds. Files are made by scripts/make-tones.py and live at the top of public/. */
export const REMINDER_TONES: { id: ToneId; label: string; description: string }[] = [
  { id: 'chime', label: 'Chime', description: 'Two soft bell notes' },
  { id: 'bell', label: 'Bell', description: 'One warm, slow bell' },
  { id: 'harp', label: 'Harp', description: 'Four rising notes' },
  { id: 'glass', label: 'Glass', description: 'Two light, high taps' },
  { id: 'marimba', label: 'Marimba', description: 'Two round, wooden notes' },
  { id: 'none', label: 'No sound', description: 'Reminders arrive silently' },
];
/** Sound name for an iPhone notification. The app copies public/tone-X.wav to Library/Sounds/reminder-X.wav at launch (AppDelegate.swift). */
export const notificationSound = (id: ToneId) => (id === 'none' ? undefined : `reminder-${id}.wav`);
/** Address of the same tone for playing a preview inside the app. */
export const previewUrl = (id: ToneId) => (id === 'none' ? undefined : `/tone-${id}.wav`);

export const COFFEE_TIP = '☕ Had coffee? Wait approximately 1–2 hours before taking your iron.';

export const MISSED_DOSE_NOTE =
  'Missed one? Please don’t double up on your next dose. Follow your product’s instructions, or ask a pharmacist or doctor what to do.';

export const DISCLAIMER =
  'Tips here are general and educational — not medical advice. They don’t replace guidance from your doctor or pharmacist, or the instructions that came with your supplements and device.';

/**
 * Educational tips. Wording avoids doses, diagnoses and promises of results.
 * Based on the NIH Office of Dietary Supplements fact sheets for iron,
 * magnesium and vitamin D, and standard LED-mask manufacturer guidance.
 */
export const DEFAULT_TIPS: Tip[] = [
  // Iron
  { id: 'iron-coffee', category: 'iron', featured: true, text: 'Coffee and tea contain compounds (polyphenols) that can reduce iron absorption. Try to keep them about 1–2 hours away from your iron.' },
  { id: 'iron-calcium', category: 'iron', text: 'Calcium supplements and dairy — milk, yogurt, cheese — can interfere with iron absorption. Spacing them apart can help.' },
  { id: 'iron-vitc', category: 'iron', text: 'Vitamin C can help your body absorb iron — for example, a small glass of orange juice or some fruit alongside it.' },
  { id: 'iron-empty', category: 'iron', text: 'Iron is often absorbed best on an empty stomach. If it upsets your stomach, taking it with a small amount of food is a common alternative — check your product’s directions.' },
  { id: 'iron-meds', category: 'iron', text: 'Some medicines, including antacids and certain antibiotics, can interact with iron. A pharmacist can tell you how far apart to take them.' },
  { id: 'iron-side', category: 'iron', text: 'Iron can sometimes cause darker stools, constipation or nausea. If side effects bother you, mention it to your pharmacist or doctor.' },
  { id: 'iron-kids', category: 'iron', text: 'Store iron supplements out of reach of children — accidental iron overdose is dangerous for little ones.' },
  // Red light mask
  { id: 'mask-duration', category: 'mask', featured: true, text: 'Follow the manufacturer’s recommended session length. Consistency matters more than making sessions longer.' },
  { id: 'mask-frequency', category: 'mask', text: 'Don’t use the mask more often than the manufacturer recommends — more is not better.' },
  { id: 'mask-eyes', category: 'mask', text: 'Follow your device’s eye-protection instructions, including whether to keep your eyes closed or use the provided goggles.' },
  { id: 'mask-clean', category: 'mask', text: 'Clean the mask the way the manufacturer describes, so it stays hygienic and isn’t damaged by the wrong cleaner.' },
  { id: 'mask-skin', category: 'mask', text: 'Skip sessions on irritated, broken or sunburned skin unless the manufacturer or a healthcare professional says it’s fine.' },
  { id: 'mask-prep', category: 'mask', text: 'Most devices are used on clean, dry skin. Check your manual for whether to apply skincare before or after.' },
  // Vitamin D
  { id: 'vitd-fat', category: 'vitaminD', featured: true, text: 'Vitamin D is fat-soluble, so taking it with a meal or snack that contains some fat may help your body absorb it.' },
  { id: 'vitd-label', category: 'vitaminD', text: 'More isn’t better: very high amounts of vitamin D over time can be harmful. Stick to your product’s label or your healthcare professional’s advice.' },
  { id: 'vitd-double', category: 'vitaminD', text: 'Check your other products — multivitamins and some calcium supplements already contain vitamin D, so you don’t take more than intended.' },
  { id: 'vitd-calcium', category: 'vitaminD', text: 'If your vitamin D product also contains calcium, keep it apart from your iron, since calcium can reduce iron absorption.' },
  { id: 'vitd-meds', category: 'vitaminD', text: 'Some medicines (for example certain steroids and some weight-loss or cholesterol medicines) can affect vitamin D. A pharmacist can advise on your own medicines.' },
  // Magnesium
  { id: 'mag-consistent', category: 'magnesium', featured: true, text: 'Consistency is what matters most — take magnesium on the schedule recommended by your product or healthcare professional.' },
  { id: 'mag-gi', category: 'magnesium', text: 'Some forms of magnesium can cause stomach upset or loose stools. If that happens, a pharmacist can suggest options.' },
  { id: 'mag-iron', category: 'magnesium', text: 'As a practical precaution, keep magnesium at least 2 hours apart from iron. With iron at 9 PM and magnesium at 11 PM, your default reminders already do this.' },
  { id: 'mag-meds', category: 'magnesium', text: 'Certain medicines — for example some antibiotics and thyroid medicines — can interact with magnesium. Ask a pharmacist for advice about your own medicines.' },
  // General
  { id: 'gen-missed', category: 'general', featured: true, text: MISSED_DOSE_NOTE },
  { id: 'gen-edu', category: 'general', text: 'These tips are educational and general. Your doctor or pharmacist knows your situation best.' },
];

/** Shown for a routine she added herself, until she writes tips of her own for it. */
export const CUSTOM_ROUTINE_TIP =
  'Follow the directions that came with it, and ask a pharmacist how it fits with your other supplements and medicines.';

export const GENERAL_LABEL = 'General';
