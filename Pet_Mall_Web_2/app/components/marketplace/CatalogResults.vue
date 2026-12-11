<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'
import type { CatalogQuery, CatalogSort } from '~/types/catalog'

const route = useRoute()
const filters = computed<CatalogQuery>(() => {
  const { search, category, sort, page, type, petType } = route.query
  const pageNumber = Number(typeof page === 'string' ? page : 1)
  return {
    search: typeof search === 'string' ? search.trim().slice(0, 160) : '',
    category: typeof category === 'string' ? category.trim().slice(0, 80) : '',
    type: type === 'product' || type === 'service' ? type : 'all',
    petType: petType === 'dogs' || petType === 'cats' || petType === 'other' ? petType : undefined,
    sort: sort === 'price_asc' || sort === 'price_desc' ? sort : 'newest',
    page: Number.isInteger(pageNumber) && pageNumber >= 1 && pageNumber <= 1_000_000 ? pageNumber : 1,
  }
})
const { data, status, refresh } = await useCatalog().list(filters)
const loading = computed(() => status.value === 'pending' || status.value === 'idle')
const categories = computed(() => data.value?.categories ?? [])
const lastPage = computed(() => data.value ? Math.max(1, Math.ceil(data.value.total / data.value.pageSize)) : 1)

function changeFilters(update: Partial<CatalogQuery>) {
  const next = { ...filters.value, page: 1, ...update }
  return navigateTo({
    path: '/marketplace',
    query: {
      search: next.search || undefined,
      category: next.category || undefined,
      type: next.type,
      petType: next.petType,
      sort: next.sort === 'newest' ? undefined : next.sort,
      page: next.page > 1 ? next.page : undefined,
    },
    hash: '#catalog',
  })
}

function changeSort(event: Event) {
  const sort = (event.target as HTMLSelectElement).value as CatalogSort
  return changeFilters({ sort })
}
</script>

<template>
  <section id="catalog" aria-labelledby="catalog-title" class="scroll-mt-32 space-y-5 md:scroll-mt-20">
    <div v-reveal="'text'" class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 id="catalog-title" class="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
          {{ filters.search ? 'Search results' : filters.type === 'service' ? 'Browse services' : filters.type === 'product' ? 'Browse products' : 'Browse the marketplace' }}
        </h2>
      </div>
      <div class="flex items-center gap-2 text-sm font-semibold text-stone-700">
        <label for="catalog-sort">Sort</label>
        <select
          id="catalog-sort"
          :value="filters.sort"
          class="rounded-xl border border-warm-200 bg-white px-3 py-2 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          @change="changeSort"
        >
          <option value="newest">Newest first</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
        </select>
      </div>
    </div>

    <div v-if="categories.length || filters.category" v-reveal role="group" aria-label="Filter by category" class="flex flex-wrap gap-2">
      <button
        type="button"
        class="category-button"
        :aria-pressed="!filters.category"
        @click="changeFilters({ category: '' })"
      >
        All categories
      </button>
      <button
        v-for="category in categories"
        :key="category"
        type="button"
        class="category-button"
        :aria-pressed="filters.category === category"
        @click="changeFilters({ category })"
      >
        {{ category }}
      </button>
    </div>

    <p v-if="data && status === 'success'" class="text-sm text-stone-600 [overflow-wrap:anywhere]" role="status">
      {{ data.total }} {{ data.total === 1 ? 'result' : 'results' }}<span v-if="filters.search"> matching “{{ filters.search }}”</span>
    </p>

    <div :aria-busy="loading">
      <div v-if="loading" class="space-y-3">
        <p role="status" class="text-sm text-stone-600">Loading listings…</p>
        <div aria-hidden="true" class="grid grid-cols-2 gap-3 motion-safe:animate-pulse sm:gap-5 lg:grid-cols-4">
          <div v-for="item in 4" :key="item" class="aspect-[4/5] rounded-2xl border border-warm-200 bg-warm-100" />
        </div>
      </div>
      <div v-else-if="status === 'error'" class="rounded-2xl border border-warm-200 bg-white p-8 text-center shadow-card">
        <h3 class="font-bold text-stone-900">Listings are temporarily unavailable</h3>
        <p role="alert" class="mt-1 text-sm text-stone-600">The catalog could not load.</p>
        <BaseButton class="mt-4" @click="refresh()">Try again</BaseButton>
      </div>
      <div v-else-if="!data?.items.length" class="rounded-2xl border border-warm-200 bg-white p-8 text-center shadow-card">
        <h3 class="font-bold text-stone-900">No matching listings</h3>
        <NuxtLink to="/marketplace" class="mt-4 inline-block text-sm font-semibold text-brand-700 hover:underline">Back to marketplace</NuxtLink>
      </div>
      <template v-else>
        <ul v-reveal.group class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
          <li v-for="product in data.items" :key="product.id" class="relative min-w-0 hover:z-10">
            <MarketplaceProductCard :product="product" />
          </li>
        </ul>
        <nav v-if="lastPage > 1" aria-label="Listing pages" class="mt-6 flex flex-wrap items-center justify-center gap-3">
          <BaseButton :disabled="data.page <= 1" @click="changeFilters({ page: data.page - 1 })">Previous</BaseButton>
          <span class="text-sm text-stone-600">Page {{ data.page }} of {{ lastPage }}</span>
          <BaseButton :disabled="data.page >= lastPage" @click="changeFilters({ page: data.page + 1 })">Next</BaseButton>
        </nav>
      </template>
    </div>
  </section>
</template>

<style scoped>
.category-button {
  @apply max-w-full rounded-full border border-warm-200 bg-white px-3.5 py-2 text-sm font-semibold text-stone-700 transition-colors hover:bg-warm-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600;
  overflow-wrap: anywhere;
}

.category-button[aria-pressed='true'] {
  @apply border-brand-200 bg-brand-50 text-brand-800;
}
</style>
