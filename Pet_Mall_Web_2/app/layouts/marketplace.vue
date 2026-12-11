<script setup lang="ts">
import { useStorefrontToast } from '~/composables/cart/useCart'

const { toastMessage } = useStorefrontToast()
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-[#fbf5f4] font-sans text-stone-800 selection:bg-brand-500 selection:text-white">
    <LayoutAppHeader home-to="/" responsive-navigation>
      <template #navigation>
        <MarketplaceCatalogNavigation />
      </template>
    </LayoutAppHeader>
    <main class="mx-auto w-full max-w-[1440px] flex-1 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
      <slot />
    </main>
    <LayoutTrustBadges />
    <LayoutAppFooter>
      <template #links>
        <div>
          <h2 class="mb-3 text-xs font-bold uppercase tracking-wider text-stone-200">Shop &amp; Explore</h2>
          <ul class="space-y-2 text-sm text-stone-400">
            <li><NuxtLink to="/marketplace?type=product&petType=dogs#catalog" class="hover:text-brand-400">Puppy products</NuxtLink></li>
            <li><NuxtLink to="/marketplace?type=product&petType=cats#catalog" class="hover:text-brand-400">Cat essentials</NuxtLink></li>
            <li><NuxtLink to="/marketplace?type=product#catalog" class="hover:text-brand-400">All products</NuxtLink></li>
          </ul>
        </div>
        <div>
          <h2 class="mb-3 text-xs font-bold uppercase tracking-wider text-stone-200">Services</h2>
          <ul class="space-y-2 text-sm text-stone-400">
            <li><NuxtLink to="/marketplace?type=service&petType=dogs#catalog" class="hover:text-brand-400">Dog services</NuxtLink></li>
            <li><NuxtLink to="/marketplace?type=service&petType=cats#catalog" class="hover:text-brand-400">Cat services</NuxtLink></li>
            <li><NuxtLink to="/marketplace?type=service#catalog" class="hover:text-brand-400">All services</NuxtLink></li>
          </ul>
        </div>
      </template>
    </LayoutAppFooter>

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
