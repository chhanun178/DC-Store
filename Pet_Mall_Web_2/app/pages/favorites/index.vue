<script setup lang="ts">
import { useCart, useStorefrontToast } from '~/composables/cart/useCart'
import { useFavorites } from '~/composables/favorites/useFavorites'
import type { FavoriteCategory, FavoriteItem } from '~/types/storefront'

definePageMeta({ layout: 'marketplace' })
useHead({ title: 'Favorites & Wishlist | PetMall' })

const { items: saved, loading, isFavorite, toggleFavorite, isPurchasable, toCartProduct } = useFavorites()
const cart = useCart()
const { showToast } = useStorefrontToast()

type Tab = 'all' | FavoriteCategory
type AvailabilityFilter = 'all' | 'in-stock' | 'low-stock' | 'out-of-stock' | 'unavailable' | 'bookable'
type Sort = 'recent' | 'price-asc' | 'price-desc' | 'rating'

const INITIAL_VISIBLE = 8
const activeTab = ref<Tab>('all')
const search = ref('')
const availability = ref<AvailabilityFilter>('all')
const sort = ref<Sort>('recent')
const showAll = ref(false)

const countFor = (category: FavoriteCategory) => saved.value.filter(item => item.category === category).length

const tabs = computed<{ id: Tab, label: string, count: number }[]>(() => [
  { id: 'all', label: 'All Saved', count: saved.value.length },
  { id: 'canine', label: 'Canine Essentials', count: countFor('canine') },
  { id: 'feline', label: 'Feline Wellness', count: countFor('feline') },
  { id: 'service', label: 'Bookmarked Services', count: countFor('service') },
])

const sorters: Record<Sort, (a: FavoriteItem, b: FavoriteItem) => number> = {
  'recent': (a, b) => b.savedOrder - a.savedOrder,
  'price-asc': (a, b) => a.priceCents - b.priceCents,
  'price-desc': (a, b) => b.priceCents - a.priceCents,
  'rating': (a, b) => b.rating - a.rating || b.reviews - a.reviews,
}

const filtered = computed(() => {
  const term = search.value.trim().toLowerCase()
  return saved.value
    .filter(item => activeTab.value === 'all' || item.category === activeTab.value)
    .filter(item => availability.value === 'all' || item.availability === availability.value)
    .filter(item => !term || `${item.name} ${item.boutique} ${item.detail}`.toLowerCase().includes(term))
    .sort(sorters[sort.value])
})

const visible = computed(() => (showAll.value ? filtered.value : filtered.value.slice(0, INITIAL_VISIBLE)))
const hiddenCount = computed(() => filtered.value.length - visible.value.length)

watch([activeTab, availability, search, sort], () => { showAll.value = false })

const inCart = (id: string) => cart.items.value.some(entry => entry.id === id)

function moveToCart(item: FavoriteItem) {
  if (!isPurchasable(item)) return
  cart.add(toCartProduct(item))
}

function addAllInStock() {
  const ready = saved.value.filter(item => isPurchasable(item) && !inCart(item.id))
  if (!ready.length) {
    showToast('Every in-stock favorite is already in your cart')
    return
  }
  void cart.addMany(ready.map(toCartProduct))
}

function resetFilters() {
  activeTab.value = 'all'
  availability.value = 'all'
  search.value = ''
}
</script>

<template>
  <div class="space-y-8">
    <!-- Breadcrumb + intro -->
    <section>
      <nav aria-label="Breadcrumb" class="text-xs text-stone-500">
        <ol class="flex flex-wrap items-center gap-1.5">
          <li><NuxtLink to="/marketplace" class="hover:text-brand-600">Marketplace</NuxtLink></li>
          <li aria-hidden="true">/</li>
          <li><NuxtLink to="/profile" class="hover:text-brand-600">Customer Account</NuxtLink></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" class="font-semibold text-[#141b2b]">Favorites &amp; Wishlist</li>
        </ol>
      </nav>

      <div class="mt-4 max-w-2xl">
        <h1 class="text-2xl font-bold tracking-tight text-[#141b2b] sm:text-3xl">My Saved Favorites &amp; Wishlists</h1>
        <p class="mt-2 text-sm leading-relaxed text-stone-500">
          Everything you've hearted across PetMall's artisan stalls and spa studios, organized by pet so restocking and booking take seconds.
        </p>
      </div>
    </section>

    <!-- Category tabs + bulk action -->
    <section class="space-y-4">
      <div class="flex flex-col gap-3 border-b border-warm-200 lg:flex-row lg:items-end lg:justify-between">
        <div role="tablist" aria-label="Wishlist categories" class="no-scrollbar -mx-4 flex overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <button
            v-for="tab in tabs"
            :id="`tab-${tab.id}`"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="activeTab === tab.id"
            aria-controls="favorites-panel"
            class="-mb-px whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold transition-colors"
            :class="activeTab === tab.id ? 'border-brand-600 text-brand-700' : 'border-transparent text-stone-500 hover:text-stone-800'"
            @click="activeTab = tab.id"
          >
            {{ tab.label }} <span class="ml-0.5 rounded-full px-1.5 text-[11px]" :class="activeTab === tab.id ? 'bg-brand-50' : 'bg-warm-100'">{{ tab.count }}</span>
          </button>
        </div>
        <button type="button" class="mb-3 inline-flex items-center justify-center gap-2 self-start rounded-full bg-brand-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-brand-600/30 transition-colors hover:bg-brand-700 lg:self-auto" @click="addAllInStock">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
          Add All In-Stock to Cart
        </button>
      </div>

      <!-- Search + filters -->
      <div class="flex flex-col gap-3 sm:flex-row">
        <div class="relative flex-1">
          <label for="favorites-search" class="sr-only">Search saved items</label>
          <svg class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z" /></svg>
          <input id="favorites-search" v-model="search" type="search" placeholder="Search saved items…" class="h-11 w-full rounded-xl border border-warm-200 bg-white pl-10 pr-4 text-sm placeholder-stone-400 focus:border-brand-400 focus:outline-none">
        </div>
        <div class="grid grid-cols-2 gap-3 sm:flex">
          <label class="sr-only" for="favorites-availability">Availability</label>
          <select id="favorites-availability" v-model="availability" class="h-11 rounded-xl border border-warm-200 bg-white px-3 text-sm font-medium focus:border-brand-400 focus:outline-none">
            <option value="all">All availability</option>
            <option value="in-stock">In stock</option>
            <option value="low-stock">Low stock</option>
            <option value="out-of-stock">Back-order</option>
            <option value="unavailable">Unavailable</option>
            <option value="bookable">Bookable services</option>
          </select>
          <label class="sr-only" for="favorites-sort">Sort by</label>
          <select id="favorites-sort" v-model="sort" class="h-11 rounded-xl border border-warm-200 bg-white px-3 text-sm font-medium focus:border-brand-400 focus:outline-none">
            <option value="recent">Recently Added</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>
        </div>
      </div>

      <!-- Results panel -->
      <div id="favorites-panel" role="tabpanel" :aria-labelledby="`tab-${activeTab}`">
        <div v-if="visible.length" v-reveal.group class="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <FavoritesItemCard
            v-for="item in visible"
            :key="item.id"
            :item="item"
            :favorite="isFavorite(item.id)"
            :in-cart="inCart(item.id)"
            @toggle="toggleFavorite(item)"
            @move-to-cart="moveToCart(item)"
            @book="showToast(`Booking for ${item.name} opens soon`)"
          />
        </div>
        <div v-else-if="loading" class="rounded-2xl border border-warm-200 bg-white px-6 py-12 text-center" aria-busy="true">
          <p role="status" class="text-sm text-stone-500">Loading your favorites…</p>
        </div>
        <div v-else-if="!saved.length" class="rounded-2xl border border-dashed border-warm-300 bg-white px-6 py-12 text-center">
          <p class="text-sm font-semibold">You haven't saved any products yet.</p>
          <NuxtLink to="/marketplace" class="mt-3 inline-block text-xs font-bold text-brand-600 hover:underline">Browse the marketplace</NuxtLink>
        </div>
        <div v-else class="rounded-2xl border border-dashed border-warm-300 bg-white px-6 py-12 text-center">
          <p class="text-sm font-semibold">No saved items match these filters.</p>
          <button type="button" class="mt-3 text-xs font-bold text-brand-600 hover:underline" @click="resetFilters">Clear filters</button>
        </div>
        <div v-if="hiddenCount > 0" class="mt-6 text-center">
          <button type="button" class="rounded-full border border-warm-300 bg-white px-5 py-2.5 text-xs font-bold text-stone-700 hover:border-brand-300 hover:text-brand-700" @click="showAll = true">
            Show {{ hiddenCount }} more saved item{{ hiddenCount === 1 ? '' : 's' }}
          </button>
        </div>
      </div>
    </section>

    <FavoritesShareCard v-reveal />
  </div>
</template>
