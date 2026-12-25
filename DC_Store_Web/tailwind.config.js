import motion from './tailwind.motion.js'
import { themeColors } from './app/theme/colors.ts'

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './app/**/*.{vue,js,ts,jsx,tsx}',
    './app.vue',
  ],
  theme: {
    fontFamily: {
      sans: ['"Google Sans"', 'sans-serif'],
    },
    extend: {
      colors: {
        brand: themeColors.brand,
        warm: themeColors.warm,
        petdark: themeColors.petdark,
      },
      fontFamily: {
        sans: ['"Google Sans"', 'sans-serif'],
        'google-sans': ['"Google Sans"', 'sans-serif'],
      },
      boxShadow: {
        card: '0 4px 14px -2px rgba(3, 4, 94, 0.08), 0 2px 6px -1px rgba(3, 4, 94, 0.04)',
        'card-hover': '0 10px 24px -4px rgba(3, 4, 94, 0.12), 0 4px 10px -2px rgba(3, 4, 94, 0.06)',
        // Reference "project card" elevation (used by .project-card in tailwind.css)
        project: '0 4px 12px rgba(0, 0, 0, 0.03), 0 12px 32px rgba(0, 0, 0, 0.06)',
        'project-hover': '0 6px 16px rgba(0, 0, 0, 0.05), 0 18px 40px rgba(0, 0, 0, 0.09)',
      },
      // Motion tokens (see tailwind.motion.js). Easings follow the reveal reference:
      // a soft quint-out for opacity, an expo-out for movement, and the reference's
      // softer curve for card hover pops.
      transitionTimingFunction: {
        DEFAULT: 'cubic-bezier(0.22, 1, 0.36, 1)',
        'out-quint': 'cubic-bezier(0.22, 1, 0.36, 1)',
        'out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
        'out-soft': 'cubic-bezier(0.25, 1, 0.5, 1)',
      },
      transitionDuration: {
        DEFAULT: '200ms',
      },
      keyframes: {
        'pm-reveal-fade': { from: { opacity: '0' }, to: { opacity: '1' } },
        'pm-reveal-rise': { from: { translate: '0 var(--reveal-distance)' }, to: { translate: '0 0' } },
        'pm-reveal-zoom': { from: { scale: '0.96' }, to: { scale: '1' } },
        'pm-reveal-clip': {
          from: { clipPath: 'inset(0 0 100% 0)', translate: '0 var(--reveal-distance)' },
          to: { clipPath: 'inset(-0.25em)', translate: '0 0' },
        },
      },
      // `backwards` (not `both`) so finished elements keep their own opacity/transform.
      animation: {
        'reveal-fade': 'pm-reveal-fade var(--reveal-fade-duration) var(--reveal-ease-fade) var(--reveal-delay, 0s) backwards',
        'reveal-up': 'pm-reveal-fade var(--reveal-fade-duration) var(--reveal-ease-fade) var(--reveal-delay, 0s) backwards, pm-reveal-rise var(--reveal-rise-duration) var(--reveal-ease-rise) var(--reveal-delay, 0s) backwards',
        'reveal-zoom': 'pm-reveal-fade var(--reveal-fade-duration) var(--reveal-ease-fade) var(--reveal-delay, 0s) backwards, pm-reveal-zoom var(--reveal-rise-duration) var(--reveal-ease-rise) var(--reveal-delay, 0s) backwards',
        'reveal-text': 'pm-reveal-fade var(--reveal-fade-duration) var(--reveal-ease-fade) var(--reveal-delay, 0s) backwards, pm-reveal-clip var(--reveal-rise-duration) var(--reveal-ease-rise) var(--reveal-delay, 0s) backwards',
      },
    },
  },
  plugins: [motion],
}
