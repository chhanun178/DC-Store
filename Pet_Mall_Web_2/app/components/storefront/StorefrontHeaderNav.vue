<script setup lang="ts">
// Customer storefront navigation rendered inside the shared LayoutAppHeader #navigation slot.
// Products/Services/Deals link to Anchhy's /marketplace routes (available once main is merged in).
import { useCart } from '~/composables/cart/useCart'
import { useFavorites } from '~/composables/favorites/useFavorites'

const { itemCount } = useCart()
const { savedCount } = useFavorites()
const route = useRoute()
const query = ref('')

const links = [
  { label: 'Products', to: '/marketplace?type=product' },
  { label: 'Services', to: '/marketplace?type=service' },
  { label: 'Deals', to: '/marketplace?type=all' },
  { label: 'Boutiques', to: '/vendors/velvet-paws' },
]

function search() {
  const term = query.value.trim()
  navigateTo({ path: '/marketplace', query: term ? { type: 'all', search: term } : { type: 'all' } })
}

const iconClass = 'relative grid h-9 w-9 place-items-center rounded-full text-stone-600 transition-colors hover:bg-[#fbf0ec] hover:text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500'
</script>

<template>
  <div class="mx-1 flex min-w-0 flex-1 items-center justify-end gap-3 sm:mx-4 lg:gap-5">
    <nav aria-label="Storefront" class="hidden items-center gap-5 text-sm font-semibold text-[#141b2b] xl:flex">
      <NuxtLink v-for="link in links" :key="link.label" :to="link.to" class="whitespace-nowrap transition-colors hover:text-brand-600">
        {{ link.label }}
      </NuxtLink>
    </nav>

    <form role="search" class="hidden min-w-0 max-w-md flex-1 md:flex" @submit.prevent="search">
      <label for="storefront-search" class="sr-only">Search products and services</label>
      <input
        id="storefront-search"
        v-model="query"
        type="search"
        placeholder="Search balms, treats, groomers…"
        class="h-9 min-w-0 flex-1 rounded-l-full border border-r-0 border-warm-200 bg-[#fdf8f6] px-4 text-sm text-stone-800 placeholder-stone-400 focus:border-brand-400 focus:outline-none"
      >
      <button type="submit" class="h-9 shrink-0 rounded-r-full bg-brand-600 px-4 text-xs font-bold text-white transition-colors hover:bg-brand-700">
        Search
      </button>
    </form>

    <div class="flex shrink-0 items-center gap-0.5">
      <NuxtLink to="/messages" :class="[iconClass, 'max-sm:hidden']" aria-label="Messages" title="Messages">
        <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
      </NuxtLink>
      <NuxtLink
        to="/favorites"
        :class="[iconClass, 'max-sm:hidden', { 'bg-[#fbf0ec] text-brand-700': route.path.startsWith('/favorites') }]"
        :aria-label="`Favorites, ${savedCount} saved`"
        title="Favorites"
      >
        <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
        </svg>
      </NuxtLink>
      <NuxtLink
        to="/cart"
        :class="[iconClass, { 'bg-[#fbf0ec] text-brand-700': route.path.startsWith('/cart') }]"
        :aria-label="`Cart, ${itemCount} items`"
        title="Cart"
      >
        <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
        <span
          v-if="itemCount > 0"
          class="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-brand-600 px-1 text-center text-[10px] font-bold leading-[18px] text-white ring-2 ring-white"
          aria-hidden="true"
        >{{ itemCount > 99 ? '99+' : itemCount }}</span>
      </NuxtLink>
    </div>
  </div>
</template>
