<script setup lang="ts">
withDefaults(defineProps<{
  type?: 'button' | 'submit' | 'reset'
  variant?: 'primary' | 'secondary' | 'danger'
  disabled?: boolean
}>(), {
  type: 'button',
  variant: 'secondary',
})

const variants = {
  primary: 'border-brand-400 bg-brand-400 text-stone-900 enabled:hover:border-brand-500 enabled:hover:bg-brand-500',
  secondary: 'border-warm-200 bg-white text-stone-700 enabled:hover:bg-warm-100',
  danger: 'border-red-700 bg-red-700 text-white enabled:hover:border-red-800 enabled:hover:bg-red-800',
}
</script>

<template>
  <button
    :type="type"
    :disabled="disabled"
    class="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold shadow-card transition-[color,background-color,border-color,transform] motion-safe:active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-50"
    :class="variants[variant]"
  >
    <slot />
  </button>
</template>
