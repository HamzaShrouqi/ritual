/** @type {import('tailwindcss').Config} */
const tone = (name) => `rgb(var(--${name}) / <alpha-value>)`;
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: tone('ivory'),
        card: tone('card'),
        ink: tone('ink'),
        muted: tone('muted'),
        line: tone('line'),
        beige: tone('beige'),
        sage: { DEFAULT: tone('sage'), deep: tone('sage-deep'), soft: tone('sage-soft') },
        rose: { DEFAULT: tone('rose'), deep: tone('rose-deep'), soft: tone('rose-soft') },
        lavender: { DEFAULT: tone('lavender'), deep: tone('lavender-deep'), soft: tone('lavender-soft') },
        honey: { DEFAULT: tone('honey'), deep: tone('honey-deep'), soft: tone('honey-soft') },
        sky: { DEFAULT: tone('sky'), deep: tone('sky-deep'), soft: tone('sky-soft') },
        clay: { DEFAULT: tone('clay'), deep: tone('clay-deep'), soft: tone('clay-soft') },
      },
      fontFamily: {
        display: ['"Fraunces Variable"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans Variable"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgb(var(--shadow) / 0.04), 0 8px 24px -8px rgb(var(--shadow) / 0.10)',
        lift: '0 2px 4px rgb(var(--shadow) / 0.05), 0 16px 40px -12px rgb(var(--shadow) / 0.18)',
      },
      borderRadius: { '4xl': '2rem' },
      keyframes: {
        'fade-up': { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
        pop: { '0%': { transform: 'scale(0.6)', opacity: 0 }, '60%': { transform: 'scale(1.12)', opacity: 1 }, '100%': { transform: 'scale(1)' } },
        ripple: { from: { transform: 'scale(0.4)', opacity: 0.55 }, to: { transform: 'scale(2.4)', opacity: 0 } },
        'sheet-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'none' } },
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
      },
      animation: {
        'fade-up': 'fade-up 420ms cubic-bezier(.2,.8,.2,1) both',
        pop: 'pop 480ms cubic-bezier(.2,.8,.2,1) both',
        ripple: 'ripple 700ms ease-out both',
        'sheet-up': 'sheet-up 340ms cubic-bezier(.2,.8,.2,1) both',
        'fade-in': 'fade-in 240ms ease-out both',
      },
    },
  },
  plugins: [],
};
