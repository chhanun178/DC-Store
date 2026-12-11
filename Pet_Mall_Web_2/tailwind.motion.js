// PetMall motion system: scroll reveals and page transitions.
// Tokens (keyframes, animations, easings) live in tailwind.config.js `theme`;
// this plugin turns them into the global rules used by the `v-reveal`
// directive (app/plugins/reveal.ts) and by Nuxt's page/layout transitions.
import plugin from 'tailwindcss/plugin'

const MAX_STEP = 6

// data-reveal value -> theme animation token
const VARIANTS = {
  up: 'reveal-up',
  fade: 'reveal-fade',
  image: 'reveal-zoom',
  text: 'reveal-text',
}

export default plugin(({ addBase, theme }) => {
  const keyframes = Object.fromEntries(
    Object.entries(theme('keyframes'))
      .filter(([name]) => name.startsWith('pm-reveal-'))
      .map(([name, frames]) => [`@keyframes ${name}`, frames]),
  )

  // Elements wait hidden only while JS has armed the system (html[data-pm-reveal],
  // set by an inline head script). Without JS, or with reduced motion, nothing is hidden.
  const armed = '[data-pm-reveal]'
  // Variant overrides repeat the :not(group) so they match the base rule's specificity.
  const waiting = ':not([data-revealed]):not([data-reveal="group"])'

  const steps = {}
  for (let n = 1; n <= MAX_STEP; n++) steps[`[data-reveal-step="${n}"]`] = { '--reveal-step': String(n) }

  addBase({
    ':root': {
      '--reveal-distance': '22px',
      '--reveal-fade-duration': '0.9s',
      '--reveal-rise-duration': '1.1s',
      '--reveal-ease-fade': theme('transitionTimingFunction.out-quint'),
      '--reveal-ease-rise': theme('transitionTimingFunction.out-expo'),
      '--reveal-step-delay': '0.08s',
    },
    ...keyframes,
    '[data-reveal], [data-reveal="group"] > *': { '--reveal-step': '0' },
    ...steps,
    '@media (prefers-reduced-motion: no-preference)': {
      // Hidden "before" state
      [`${armed} [data-reveal]${waiting}, ${armed} [data-reveal="group"]:not([data-revealed]) > *`]: {
        opacity: '0',
        translate: '0 var(--reveal-distance)',
      },
      [`${armed} [data-reveal="fade"]${waiting}`]: { translate: 'none' },
      [`${armed} [data-reveal="image"]${waiting}`]: { translate: 'none', scale: '0.96' },
      // No clip-path while waiting: IntersectionObserver honours the target's own clip,
      // so a fully clipped element would never intersect. The keyframe applies the mask.

      // Running state: staggered by --reveal-step. Fill mode is `backwards`, so once
      // finished the element falls back to its own styles (opacity-60, hover transforms…).
      '[data-revealed="in"], [data-reveal="group"][data-revealed="in"] > *': {
        '--reveal-delay': 'calc(var(--reveal-step) * var(--reveal-step-delay))',
      },
      ...Object.fromEntries(Object.entries(VARIANTS).map(([variant, token]) => [
        `[data-reveal="${variant}"][data-revealed="in"]`,
        { animation: theme(`animation.${token}`) },
      ])),
      '[data-reveal="group"][data-revealed="in"] > *': { animation: theme('animation.reveal-up') },

      // Nuxt page/layout transitions (configured in nuxt.config.ts). Opacity only:
      // the page content brings its own movement through the reveals.
      '.page-enter-active, .layout-enter-active': {
        transition: 'opacity 0.35s var(--reveal-ease-fade)',
      },
      '.page-leave-active, .layout-leave-active': {
        transition: 'opacity 0.15s ease-in',
      },
      '.page-enter-from, .page-leave-to, .layout-enter-from, .layout-leave-to': {
        opacity: '0',
      },

      // Native <dialog class="pm-dialog"> open/close. @starting-style gives the entry
      // frame; allow-discrete keeps display/overlay alive while it fades out on close.
      // Drawers set --dialog-from (e.g. `[--dialog-from:2rem_0]`) to slide sideways.
      '.pm-dialog, .pm-dialog::backdrop': {
        transitionProperty: 'opacity, translate, display, overlay',
        transitionDuration: '0.2s',
        transitionTimingFunction: 'ease-in',
        transitionBehavior: 'allow-discrete',
        opacity: '0',
      },
      '.pm-dialog': { translate: 'var(--dialog-from, 0 0.75rem)' },
      '.pm-dialog[open], .pm-dialog[open]::backdrop': {
        opacity: '1',
        transitionDuration: '0.35s',
        transitionTimingFunction: 'var(--reveal-ease-rise)',
      },
      '.pm-dialog[open]': { translate: '0 0' },
      '@starting-style': {
        '.pm-dialog[open], .pm-dialog[open]::backdrop': { opacity: '0' },
        '.pm-dialog[open]': { translate: 'var(--dialog-from, 0 0.75rem)' },
      },
    },
  })
})
