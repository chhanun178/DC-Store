<script setup lang="ts">
import type { Boutique } from '~/types/storefront'

const props = defineProps<{ boutique: Boutique, following: boolean }>()
defineEmits<{ toggle: [] }>()

const toggleLabel = computed(() => {
  if (props.boutique.mode === 'alerts') return props.following ? 'Alerts On' : 'Alerts Off'
  return props.following ? 'Bookmarked' : 'Bookmark'
})
</script>

<template>
  <article class="flex flex-col gap-4 rounded-2xl border border-warm-200 bg-white p-4 shadow-card sm:flex-row sm:p-5">
    <StorefrontPhoto :src="boutique.image" :alt="boutique.name" class="aspect-[16/9] w-full shrink-0 rounded-xl sm:aspect-square sm:w-32" />
    <div class="flex min-w-0 flex-1 flex-col">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="min-w-0">
          <h3 class="text-base font-bold leading-snug text-[#141b2b]">{{ boutique.name }}</h3>
          <span class="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">✓ {{ boutique.badge }}</span>
        </div>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors"
          :class="following ? 'border-brand-200 bg-brand-50 text-brand-700' : 'border-warm-200 text-stone-500 hover:border-brand-200'"
          :aria-pressed="following"
          @click="$emit('toggle')"
        >
          <svg v-if="boutique.mode === 'alerts'" class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
          <svg v-else class="h-3.5 w-3.5" :class="{ 'fill-current': following }" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>
          {{ toggleLabel }}
        </button>
      </div>
      <p class="mt-2 line-clamp-2 text-xs leading-relaxed text-stone-500">{{ boutique.description }}</p>
      <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500">
        <span class="flex items-center gap-1"><span class="text-amber-400" aria-hidden="true">★</span><span class="font-semibold text-stone-700">{{ boutique.rating.toFixed(1) }}</span> · {{ boutique.stat }}</span>
        <span class="flex items-center gap-1">
          <svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path stroke-linecap="round" stroke-linejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          {{ boutique.location }}
        </span>
      </div>
      <div class="mt-auto pt-4">
        <NuxtLink :to="`/vendors/${boutique.id}`" class="inline-flex items-center gap-1 rounded-full bg-[#141b2b] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-stone-700">
          {{ boutique.cta }} <span aria-hidden="true">→</span>
        </NuxtLink>
      </div>
    </div>
  </article>
</template>
