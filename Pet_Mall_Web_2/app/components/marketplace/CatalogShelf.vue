<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'
import type { ListingType, PetType } from '~/types/products'

const props = defineProps<{
  title: string
  description: string
  type: ListingType
  petType: PetType
}>()

const { data, status, refresh } = await useCatalog().list({
  type: props.type,
  petType: props.petType,
})
const id = useId()
const track = ref<HTMLUListElement>()
const canScrollBack = ref(false)
const canScrollForward = ref(false)

function updateControls() {
  const list = track.value
  canScrollBack.value = Boolean(list && list.scrollLeft > 1)
  canScrollForward.value = Boolean(list && list.scrollLeft + list.clientWidth < list.scrollWidth - 1)
}

watch(track, (list, _, onCleanup) => {
  updateControls()
  if (!list) return
  const observer = new ResizeObserver(updateControls)
  observer.observe(list)
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })

function scroll(direction: -1 | 1) {
  const list = track.value
  if (!list) return
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const cardWidth = list.firstElementChild?.getBoundingClientRect().width
  // Keep one card of context visible so snapping also works with a partial card at the edge.
  list.scrollBy({ left: direction * (list.clientWidth - (cardWidth ?? 0) / 2), behavior: reduceMotion ? 'auto' : 'smooth' })
}
</script>

<template>
  <section :aria-labelledby="id" class="min-w-0 space-y-3">
    <div class="flex items-end justify-between gap-4">
      <div v-reveal="'text'" class="min-w-0">
        <h2 :id="id" class="text-2xl font-extrabold leading-tight tracking-tight text-stone-900 sm:text-[28px]">{{ title }}</h2>
        <p class="mt-1 text-sm text-stone-600">{{ description }}</p>
      </div>
      <div v-if="data?.items.length" class="flex shrink-0 flex-wrap items-center justify-end gap-2">
        <NuxtLink
          :to="{ path: '/marketplace', query: { type, petType }, hash: '#catalog' }"
          class="text-sm font-semibold text-brand-700 hover:underline"
        >
          View all<span class="sr-only"> {{ title }}</span>
        </NuxtLink>
        <div v-if="canScrollBack || canScrollForward" class="flex gap-1.5">
          <button type="button" class="shelf-arrow" :aria-label="`Previous ${title} listings`" :disabled="!canScrollBack" @click="scroll(-1)">
            <svg aria-hidden="true" class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 6-6 6 6 6" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </button>
          <button type="button" class="shelf-arrow" :aria-label="`Next ${title} listings`" :disabled="!canScrollForward" @click="scroll(1)">
            <svg aria-hidden="true" class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 6 6 6-6 6" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </button>
        </div>
      </div>
    </div>
    <div v-if="status === 'pending' || status === 'idle'" class="rounded-xl border border-warm-200 bg-white p-5 text-sm text-stone-600" role="status">Loading listings…</div>
    <div v-else-if="status === 'error'" class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warm-200 bg-white p-5">
      <p class="text-sm text-stone-600" role="alert">This section could not load.</p>
      <BaseButton @click="refresh()">Try again</BaseButton>
    </div>
    <p v-else-if="!data?.items.length" class="rounded-xl border border-warm-200 bg-white p-5 text-sm text-stone-600">No listings available in this section yet.</p>
    <ul v-else ref="track" v-reveal.group class="shelf-track -mx-6 -mb-7 grid snap-x snap-mandatory scroll-px-6 grid-flow-col gap-3 overflow-x-auto px-6 pb-12 pt-5 sm:gap-4" @scroll.passive="updateControls">
      <li v-for="product in data.items" :key="product.id" class="relative min-w-0 snap-start hover:z-10">
        <MarketplaceProductCard :product="product" />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.shelf-arrow {
  @apply grid size-8 place-items-center rounded-full border border-warm-200 bg-white text-stone-700 enabled:hover:bg-brand-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-40;
}
</style>
