// Small hand-drawn decorations: flowers, a flowering sprig, butterflies and a
// little meadow. They are purely decorative (hidden from screen readers) and
// use the app's colour tokens, so they follow light and dark mode.

type Tone = 'rose' | 'lavender' | 'honey' | 'sky' | 'clay' | 'sage';
const c = (t: Tone | 'sage-deep' | 'muted', alpha = 1) => `rgb(var(--${t}) / ${alpha})`;

/** Five round petals around a small centre, drawn at (x, y). */
function Bloom({ x = 0, y = 0, r = 1, tone = 'rose' as Tone, center = 'honey' as Tone, spin = 0 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r}) rotate(${spin})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="0" cy="-5.2" rx="3.5" ry="5.2" transform={`rotate(${a})`} fill={c(tone)} />
      ))}
      <circle r="2.5" fill={c(center)} />
    </g>
  );
}

function Leaf({ x, y, angle, size = 1 }: { x: number; y: number; angle: number; size?: number }) {
  return (
    <path
      d="M0 0 C 3 -4, 9 -4, 12 0 C 9 4, 3 4, 0 0 Z"
      transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}
      fill={c('sage', 0.9)}
    />
  );
}

export function Flower({ size = 22, tone = 'rose', className = '' }: { size?: number; tone?: Tone; className?: string }) {
  return (
    <svg viewBox="-12 -12 24 24" width={size} height={size} className={className} aria-hidden>
      <Bloom tone={tone} />
    </svg>
  );
}

/** A curving stem with leaves and three flowers, for card corners. */
export function Sprig({ size = 110, className = '' }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden>
      <path d="M118 118 C 92 96, 78 70, 70 34" stroke={c('sage-deep', 0.55)} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M92 96 C 76 92, 60 88, 44 74" stroke={c('sage-deep', 0.55)} strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <Leaf x={100} y={104} angle={-150} size={1.1} />
      <Leaf x={82} y={74} angle={-110} />
      <Leaf x={78} y={66} angle={-30} size={0.9} />
      <Leaf x={64} y={86} angle={-170} size={0.9} />
      <Bloom x={70} y={30} r={1.25} tone="rose" />
      <Bloom x={42} y={72} r={1} tone="lavender" spin={20} />
      <Bloom x={96} y={58} r={0.7} tone="honey" center="clay" spin={40} />
    </svg>
  );
}

/** A butterfly that slowly opens and closes its wings. */
export function Butterfly({ size = 30, tone = 'lavender', spot = 'rose', className = '', delay = 0 }: {
  size?: number; tone?: Tone; spot?: Tone; className?: string; delay?: number;
}) {
  const wings = (
    <>
      <path d="M0 -1 C -5 -13, -18 -15, -17 -5 C -16 1, -7 2, 0 0 Z" fill={c(tone)} />
      <path d="M0 1 C -5 3, -13 6, -11 12 C -8 15, -2 9, 0 2 Z" fill={c(tone, 0.8)} />
      <circle cx="-11" cy="-6" r="2.2" fill={c(spot)} />
    </>
  );
  const style = { animationDelay: `${delay}s` };
  return (
    <svg viewBox="-20 -17 40 34" width={size} height={size * 0.85} className={`decor-float ${className}`} style={style} aria-hidden>
      <g className="decor-wing-l" style={style}>{wings}</g>
      <g className="decor-wing-r" style={style} transform="scale(-1 1)">{wings}</g>
      <ellipse rx="1.3" ry="7" fill={c('muted')} />
      <path d="M-0.5 -6 C -2 -10, -4 -12, -5 -13 M0.5 -6 C 2 -10, 4 -12, 5 -13" stroke={c('muted')} strokeWidth="0.8" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** A low row of flowers on stems, to close the bottom of a page. */
export function Meadow({ className = '' }: { className?: string }) {
  const stems: [number, number, Tone, number][] = [
    [18, 34, 'rose', 0.9], [44, 22, 'lavender', 1.1], [70, 38, 'honey', 0.8], [98, 18, 'sky', 1],
    [126, 30, 'rose', 1.2], [154, 40, 'clay', 0.8], [182, 24, 'lavender', 1], [210, 36, 'rose', 0.9],
    [238, 20, 'honey', 1.1], [266, 34, 'lavender', 0.8], [294, 26, 'rose', 1],
  ];
  return (
    <svg viewBox="0 0 312 70" className={`w-full ${className}`} aria-hidden preserveAspectRatio="xMidYMax meet">
      {stems.map(([x, top, tone, r], i) => (
        <g key={x}>
          <path d={`M${x} 70 Q ${x + (i % 2 ? 4 : -4)} ${(70 + top) / 2}, ${x} ${top}`} stroke={c('sage-deep', 0.5)} strokeWidth="1.3" fill="none" />
          <Leaf x={x} y={(70 + top) / 2 + 6} angle={i % 2 ? -40 : -140} size={0.7} />
          <Bloom x={x} y={top} r={r * 0.75} tone={tone} spin={i * 17} />
        </g>
      ))}
    </svg>
  );
}
