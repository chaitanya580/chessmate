/** @type {import('tailwindcss').Config} */
const c = (v) => `rgb(var(--${v}) / <alpha-value>)`;
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist', 'system-ui', 'sans-serif'],
        display: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        bg: c('bg'), surface: c('surface'), surface2: c('surface2'), line: c('line'),
        ink: c('ink'), muted: c('muted'), brand: c('brand'), 'brand-ink': c('brand-ink'),
        lime: c('lime'), good: c('good'), bad: c('bad'), defend: c('defend'), learn: c('learn'),
        sq: { light: c('sq-light'), dark: c('sq-dark') },
      },
      fontSize: {
        // Typography scale: 12 / 13 / 15 / 17 / 20 / 24 / 32 / 44 / 64
        xs: ['0.75rem', '1rem'], sm: ['0.8125rem', '1.25rem'], base: ['0.9375rem', '1.5rem'],
        md: ['1.0625rem', '1.6rem'], lg: ['1.25rem', '1.75rem'], xl: ['1.5rem', '2rem'],
        '2xl': ['2rem', '2.375rem'], '3xl': ['2.75rem', '3rem'], '4xl': ['4rem', '4.1rem'],
      },
      borderRadius: { xl: '0.875rem', '2xl': '1.25rem', '3xl': '1.75rem' },
      boxShadow: {
        soft: '0 1px 2px rgb(0 0 0 / 0.04), 0 4px 16px -4px rgb(0 0 0 / 0.06)',
        lift: '0 2px 4px rgb(0 0 0 / 0.04), 0 16px 40px -12px rgb(0 0 0 / 0.18)',
      },
    },
  },
  plugins: [],
};
