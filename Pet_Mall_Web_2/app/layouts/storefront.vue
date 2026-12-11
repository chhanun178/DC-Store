<script setup lang="ts">
// Customer storefront shell for Cart & Favorites. Reuses the shared header, trust badges and footer
// (no vendor sidebar). When Anchhy's layouts/marketplace.vue is merged, the two can be consolidated.
import { useStorefrontToast } from '~/composables/cart/useCart'

const { toastMessage } = useStorefrontToast()
const mobileQuery = ref('')

function mobileSearch() {
  const term = mobileQuery.value.trim()
  navigateTo({ path: '/marketplace', query: term ? { type: 'all', search: term } : { type: 'all' } })
}
</script>

<template>
  <div class="flex min-h-dvh flex-col overflow-x-hidden bg-[#fbf5f4] font-sans text-[#141b2b] selection:bg-brand-500 selection:text-white">
    <LayoutAppHeader>
      <template #navigation>
        <StorefrontHeaderNav />
      </template>
    </LayoutAppHeader>

    <!-- Mobile search row (the header search is hidden below md) -->
    <form role="search" class="flex gap-2 border-b border-warm-200/80 bg-white px-4 py-2 md:hidden" @submit.prevent="mobileSearch">
      <label for="storefront-search-mobile" class="sr-only">Search products and services</label>
      <input
        id="storefront-search-mobile"
        v-model="mobileQuery"
        type="search"
        placeholder="Search PetMall"
        class="h-10 min-w-0 flex-1 rounded-full border border-warm-200 bg-[#fdf8f6] px-4 text-sm focus:border-brand-400 focus:outline-none"
      >
      <button type="submit" class="h-10 rounded-full bg-brand-600 px-4 text-xs font-bold text-white">Search</button>
      <!-- Favorites & Messages move here on phones to keep the shared header from overflowing -->
      <NuxtLink to="/favorites" class="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-warm-200 text-stone-600 sm:hidden" aria-label="Favorites">
        <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>
      </NuxtLink>
      <NuxtLink to="/messages" class="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-warm-200 text-stone-600 sm:hidden" aria-label="Messages">
        <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
      </NuxtLink>
    </form>

    <main class="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <slot />
    </main>

    <LayoutTrustBadges />
    <LayoutAppFooter />

    <transition
      enter-active-class="transition ease-out duration-200"
      enter-from-class="translate-y-2 opacity-0"
      leave-active-class="transition ease-in duration-150"
      leave-to-class="opacity-0"
    >
      <div
        v-if="toastMessage"
        role="status"
        aria-live="polite"
        class="fixed bottom-4 left-4 right-4 z-50 flex items-center gap-3 rounded-2xl border border-stone-800 bg-stone-900 px-4 py-3 text-sm font-medium text-white shadow-xl sm:left-auto sm:right-6 sm:bottom-6 sm:max-w-sm"
      >
        <span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-500/20 font-bold text-emerald-400">✓</span>
        <span>{{ toastMessage }}</span>
      </div>
    </transition>
  </div>
</template>
