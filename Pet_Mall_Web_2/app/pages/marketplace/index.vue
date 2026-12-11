<script setup lang="ts">
import type { ListingType, PetType } from '~/types/products'

definePageMeta({ layout: 'marketplace', alias: ['/'] })
useSeoMeta({
  title: 'Shop for Pets | PetMall',
  description: 'Find pet products and services from independent sellers on PetMall.',
})

const route = useRoute()
const showResults = computed(() =>
  ['search', 'category', 'type', 'petType', 'sort', 'page'].some(key => typeof route.query[key] === 'string' && route.query[key]),
)

function isShortcutActive(query: Record<string, string>) {
  return Object.entries(query).every(([key, value]) => route.query[key] === value)
}

const shortcuts = [
  { label: 'Dogs', query: { type: 'product', petType: 'dogs' }, icon: 'M4 16v-5l2-3 4 1 2 3h7l2-2v4l-2 2v4m-8-4h8M6 20v-4H4m7 0v4M6 8 5 5l4 1 1 3' },
  { label: 'Cats', query: { type: 'product', petType: 'cats' }, icon: 'M4 11V5l4 4h8l4-4v6a8 8 0 1 1-16 0ZM9 13h.01M15 13h.01m-4 3 1 1 1-1' },
  { label: 'Dog Services', query: { type: 'service', petType: 'dogs' }, icon: 'M3 16h18M4 16v4m16-4v4M5 16V6h5v5h10v5M8 8h.01' },
  { label: 'Cat Services', query: { type: 'service', petType: 'cats' }, icon: 'M4 20V6a2 2 0 0 1 2-2h3a3 3 0 0 1 3 3m-2 3h7m-7 0a3.5 3.5 0 0 1 7 0m-6 3-2 3m5-3-2 4m5-4-2 5' },
  { label: 'Holistic Care', query: { search: 'holistic' }, icon: 'M19 4C9 4 5 8 5 13a5 5 0 0 0 5 5c5 0 9-4 9-14ZM3 21l10-10' },
  { label: 'Organic Treats', query: { search: 'treat' }, icon: 'M8 10h8a2.5 2.5 0 1 1 4 2 2.5 2.5 0 1 1-4 2H8a2.5 2.5 0 1 1-4-2 2.5 2.5 0 1 1 4-2Z' },
  { label: 'Vet & Wellness', query: { search: 'vet' }, icon: 'M4 4v5a4 4 0 0 0 8 0V4m-8 0h2m4 0h2m-4 9v3a4 4 0 0 0 8 0v-2m-2-2a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z' },
]

const shelves: { title: string; description: string; type: ListingType; petType: PetType }[] = [
  { title: 'Puppy', description: 'Nutritious foods, training aids, and everyday essentials', type: 'product', petType: 'dogs' },
  { title: 'Cats', description: 'Cozy comforts, feeding supplies, and treats', type: 'product', petType: 'cats' },
  { title: 'Puppy Services', description: 'Grooming, training, and care for dogs', type: 'service', petType: 'dogs' },
  { title: 'Cat Services', description: 'Grooming and wellness services for cats', type: 'service', petType: 'cats' },
]
</script>

<template>
  <div class="space-y-4 sm:space-y-5">
    <h1 class="sr-only">PetMall Marketplace</h1>
    <nav v-reveal.group aria-label="Shop by pet or category" class="flex flex-wrap justify-center gap-x-3 gap-y-4 sm:gap-x-6">
      <NuxtLink
        v-for="shortcut in shortcuts"
        :key="shortcut.label"
        :to="{ path: '/marketplace', query: shortcut.query }"
        :aria-current="isShortcutActive(shortcut.query) ? 'page' : undefined"
        class="group flex w-[4.5rem] flex-col items-center gap-2 rounded-xl text-center text-xs font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:w-20"
        :class="isShortcutActive(shortcut.query) ? 'text-brand-700' : 'text-stone-700'"
      >
        <span
          class="grid size-14 place-items-center rounded-xl border shadow-card transition-colors sm:size-16"
          :class="isShortcutActive(shortcut.query) ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-brand-200 bg-white text-brand-600 group-hover:bg-brand-50'"
        >
          <svg aria-hidden="true" class="size-6 sm:size-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <path :d="shortcut.icon" />
          </svg>
        </span>
        <span>{{ shortcut.label }}</span>
      </NuxtLink>
    </nav>
    <MarketplaceCatalogResults v-if="showResults" />
    <div v-else class="space-y-7 sm:space-y-10">
      <MarketplaceCatalogShelf v-for="shelf in shelves" :key="shelf.title" v-bind="shelf" />
    </div>
  </div>
</template>
