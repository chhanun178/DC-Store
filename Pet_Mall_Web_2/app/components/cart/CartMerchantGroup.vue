<script setup lang="ts">
import type { CartItem } from '~/types/storefront'

defineProps<{ name: string, items: CartItem[] }>()
</script>

<template>
  <section class="rounded-2xl border border-warm-200 bg-white shadow-card" :aria-label="`Items from ${name}`">
    <header class="flex flex-wrap items-center justify-between gap-3 border-b border-warm-200 px-4 py-3 sm:px-5">
      <h2 class="min-w-0 truncate text-sm font-bold text-stone-900">{{ name }}</h2>
      <NuxtLink to="/messages" class="inline-flex items-center gap-1.5 rounded-full border border-warm-200 px-3 py-1.5 text-xs font-semibold text-brand-700 transition-colors hover:border-brand-300 hover:bg-brand-50">
        <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
        Messages
      </NuxtLink>
    </header>
    <div class="divide-y divide-warm-200 px-4 py-5 sm:px-5">
      <CartLineItem v-for="item in items" :key="item.id" :item="item" />
    </div>
  </section>
</template>
