<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'
import { formatMoney, useCart } from '~/composables/cart/useCart'

definePageMeta({ layout: 'marketplace' })
useHead({ title: 'Your Cart | PetMall' })

const { items, savedForLater, moveSavedToCart } = useCart()
const { isAuthenticated } = useAuth()
const { cart, status, owner, load } = useShopping()

const groups = computed(() => {
  const byMerchant = new Map<string, typeof items.value>()
  for (const item of items.value) {
    byMerchant.set(item.merchantId, [...(byMerchant.get(item.merchantId) ?? []), item])
  }
  return [...byMerchant.entries()].map(([id, groupItems]) => ({
    id, name: groupItems[0]?.merchantName || id,
    items: groupItems,
  }))
})
</script>

<template>
  <div>
    <!-- Page heading -->
    <div v-reveal="'text'" class="mb-6 flex flex-col gap-4 lg:mb-8 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h1 class="mt-1.5 text-2xl font-bold tracking-tight text-[#141b2b] sm:text-3xl">Your cart</h1>
      </div>
    </div>

    <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
      <!-- Main column -->
      <div class="min-w-0 space-y-6">
        <CartDeliveryProgress v-if="cart?.items.length && cart.fulfillment === 'courier'" v-reveal />
        <CartFulfillmentOptions v-if="cart?.items.length" v-reveal />

        <template v-if="groups.length">
          <CartMerchantGroup v-for="group in groups" v-reveal :key="group.id" :name="group.name" :items="group.items" />
        </template>
        <section v-else-if="status === 'loading'" class="rounded-2xl border border-warm-200 bg-white px-6 py-12 text-center" aria-busy="true">
          <p role="status" class="text-sm text-stone-500">Loading your cart…</p>
        </section>
        <section v-else-if="owner && !cart" v-reveal class="rounded-2xl border border-warm-200 bg-white p-6" role="alert">
          <p>Your cart could not be loaded.</p>
          <button class="mt-2 text-sm font-semibold text-brand-700" @click="load">Try again</button>
        </section>
        <section v-else-if="cart" v-reveal class="rounded-2xl border border-dashed border-warm-300 bg-white px-6 py-12 text-center">
          <p class="text-4xl" aria-hidden="true">🐾</p>
          <h2 class="mt-3 text-base font-bold">Your cart is empty</h2>
          <p class="mt-1 text-sm text-stone-500">Add something from your favorites or the picks below.</p>
          <NuxtLink to="/favorites" class="mt-4 inline-flex rounded-full bg-brand-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-700">Browse Favorites</NuxtLink>
        </section>

        <section v-else v-reveal class="rounded-2xl border border-warm-200 bg-white p-6 text-center">
          <h2 class="font-bold">Your customer cart</h2>
          <p v-if="isAuthenticated" class="mt-2 text-sm text-stone-600">Sign in with a customer account to shop.</p>
          <NuxtLink v-else to="/auth/login?redirect=/cart" class="mt-3 inline-block text-sm font-semibold text-brand-700">Sign in to see your cart</NuxtLink>
        </section>

        <!-- Saved for later -->
        <section v-if="savedForLater.length" v-reveal class="rounded-2xl border border-warm-200 bg-white p-5 shadow-card" aria-labelledby="saved-title">
          <h2 id="saved-title" class="mb-3 text-sm font-bold">Saved for Later ({{ savedForLater.length }})</h2>
          <ul class="divide-y divide-warm-200">
            <li v-for="item in savedForLater" :key="item.id" class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <StorefrontPhoto :src="item.image" :alt="item.name" class="h-14 w-14 shrink-0 rounded-lg" />
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-semibold">{{ item.name }}</p>
                <p class="text-xs text-stone-500">{{ formatMoney(item.priceCents) }}</p>
              </div>
              <button type="button" class="shrink-0 rounded-full border border-warm-200 px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-50" @click="moveSavedToCart(item.id)">Move to Cart</button>
            </li>
          </ul>
        </section>

        <CartRecommendations />
        <CartDeliveryNotes v-if="cart?.items.length" v-reveal />
      </div>

      <!-- Summary column -->
      <div v-if="cart?.items.length" class="lg:sticky lg:top-16">
        <CartOrderSummary v-reveal />
      </div>
    </div>
  </div>
</template>
