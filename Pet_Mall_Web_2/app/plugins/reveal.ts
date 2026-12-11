import type { DirectiveBinding } from 'vue'

/**
 * v-reveal: scroll-triggered entrance animation (styles in tailwind.motion.js).
 *
 *   v-reveal                  fade + rise (default)
 *   v-reveal="'fade'"         opacity only (use around fixed/sticky UI)
 *   v-reveal="'image'"        fade + gentle zoom
 *   v-reveal="'text'"         fade + rise behind a clip mask (headings)
 *   v-reveal.group            staggers the element's direct children
 *
 * Elements entering the viewport together are staggered top-to-bottom,
 * left-to-right. Each element animates once; content stays visible without JS
 * and when the user prefers reduced motion.
 */
type RevealValue = 'up' | 'fade' | 'image' | 'text'

const MAX_STEP = 6
const MAX_CHILD_STEP = 4
const ROW_TOLERANCE = 8

const variantOf = (binding: DirectiveBinding<RevealValue | undefined>) =>
  binding.modifiers.group ? 'group' : (binding.value || 'up')

export default defineNuxtPlugin((nuxtApp) => {
  let observer: IntersectionObserver | null = null
  const pending = new WeakMap<HTMLElement, number>()

  if (import.meta.client) (window as Window & { __pmReveal?: boolean }).__pmReveal = true

  const enabled = () =>
    document.documentElement.hasAttribute('data-pm-reveal')
    && 'IntersectionObserver' in window
    && window.matchMedia('(prefers-reduced-motion: no-preference)').matches

  const finish = (el: HTMLElement) => {
    el.dataset.revealed = 'done'
    pending.delete(el)
  }

  const reveal = (el: HTMLElement, step: number) => {
    if (el.dataset.reveal === 'group') {
      Array.from(el.children).forEach((child, i) => {
        (child as HTMLElement).dataset.revealStep = String(Math.min(step + Math.min(i, MAX_CHILD_STEP), MAX_STEP))
      })
      // Groups stay "in" so children rendered later (pagination, filters) animate too.
      el.dataset.revealed = 'in'
      return
    }
    el.dataset.revealStep = String(Math.min(step, MAX_STEP))
    el.dataset.revealed = 'in'
    const count = getComputedStyle(el).animationName.split(',').filter(n => n.trim() !== 'none').length
    if (count) pending.set(el, count)
    else finish(el)
  }

  function onAnimationEnd(this: HTMLElement, event: AnimationEvent) {
    if (event.target !== this || !event.animationName.startsWith('pm-reveal-')) return
    const left = (pending.get(this) ?? 1) - 1
    if (left > 0) pending.set(this, left)
    else finish(this)
  }

  const onIntersect = (entries: IntersectionObserverEntry[]) => {
    const visible: IntersectionObserverEntry[] = []
    for (const entry of entries) {
      const el = entry.target as HTMLElement
      if (entry.boundingClientRect.bottom < 0) {
        // Already scrolled past (e.g. restored scroll position): show without animating.
        observer?.unobserve(el)
        if (el.dataset.reveal === 'group') reveal(el, 0)
        else finish(el)
      }
      else if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
        visible.push(entry)
      }
    }
    visible
      .sort((a, b) => {
        const dy = a.boundingClientRect.top - b.boundingClientRect.top
        return Math.abs(dy) > ROW_TOLERANCE ? dy : a.boundingClientRect.left - b.boundingClientRect.left
      })
      .forEach((entry, i) => {
        observer?.unobserve(entry.target)
        reveal(entry.target as HTMLElement, i)
      })
  }

  nuxtApp.vueApp.directive<HTMLElement, RevealValue | undefined>('reveal', {
    // Rendered into the server HTML so above-the-fold content is hidden from the
    // first paint (only once the head script has armed html[data-pm-reveal]).
    getSSRProps: binding => ({ 'data-reveal': variantOf(binding) }),
    mounted(el, binding) {
      el.dataset.reveal = variantOf(binding)
      if (!enabled()) {
        el.dataset.revealed = 'done'
        return
      }
      el.addEventListener('animationend', onAnimationEnd)
      observer ??= new IntersectionObserver(onIntersect, { rootMargin: '0px 0px -24px 0px', threshold: 0.01 })
      observer.observe(el)
    },
    beforeUnmount(el) {
      observer?.unobserve(el)
      el.removeEventListener('animationend', onAnimationEnd)
      pending.delete(el)
    },
  })
})
