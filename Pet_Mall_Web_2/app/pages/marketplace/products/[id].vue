<script setup lang="ts">
import type { FavoriteItem } from '~/types/storefront'
import { useCart } from '~/composables/cart/useCart'
import { useFavorites } from '~/composables/favorites/useFavorites'
import BaseButton from '~/components/ui/BaseButton.vue'
import { formatProductPrice } from '~/utils/formatProductPrice'
import { useAuth } from '~/composables/auth/useAuth'

definePageMeta({ layout: 'marketplace' })

const route = useRoute()
const id = computed(() => String(route.params.id))
const { data: product, status, error, refresh } = await useCatalog().detail(id)
const loading = computed(() => status.value === 'idle' || status.value === 'pending')
const unavailable = computed(() => error.value?.statusCode === 404 || error.value?.statusCode === 400)

if (import.meta.server && error.value) {
  setResponseStatus(unavailable.value ? 404 : 503)
}

useSeoMeta({
  title: () => product.value ? `${product.value.name} | PetMall` : 'Product Details | PetMall',
  description: () => product.value?.description || product.value?.subtitle || 'Explore products from independent sellers on PetMall.',
})

const petTypes = { all: 'All pets', dogs: 'Dogs', cats: 'Cats', other: 'Other pets' }

const { isAuthenticated, isCustomer } = useAuth()
const cart = useCart()
const favorites = useFavorites()
const messageOpen = ref(route.query.compose === '1')
function listingItem() {
  const p = product.value!
  return {
    id: p.id, name: p.name, kind: p.type, boutique: p.sellerName, merchantId: 'catalog:' + p.sellerName,
    detail: p.subtitle, priceCents: p.priceCents, image: p.imageUrl ?? '', petId: 'unassigned',
    category: p.type === 'service' ? 'service' : p.petType === 'cats' ? 'feline' : p.petType === 'dogs' ? 'canine' : 'general',
    availability: !p.inStock ? 'out-of-stock' : p.type === 'service' ? 'bookable' : 'in-stock',
    rating: 0, reviews: 0, savedOrder: Date.now(),
  } satisfies FavoriteItem
}
const authReady = ref(false)
onMounted(() => { authReady.value = true })

function openMessageSeller() {
  messageOpen.value = true
}
</script>

<template>
  <div class="space-y-5">
    <nav v-reveal="'fade'" aria-label="Breadcrumb" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-600">
      <NuxtLink to="/marketplace" class="font-semibold text-brand-700 hover:underline">Marketplace</NuxtLink>
      <template v-if="product && status === 'success'">
        <span aria-hidden="true">/</span>
        <NuxtLink
          :to="{ path: '/marketplace', query: { category: product.category, type: product.type }, hash: '#catalog' }"
          class="font-semibold text-brand-700 hover:underline [overflow-wrap:anywhere]"
        >
          {{ product.category }}
        </NuxtLink>
      </template>
      <span aria-hidden="true">/</span>
      <span aria-current="page" class="min-w-0 [overflow-wrap:anywhere]">
        {{ product && status === 'success' ? product.name : 'Product details' }}
      </span>
    </nav>

    <div v-if="loading" class="space-y-4" aria-busy="true">
      <p role="status" class="text-sm text-stone-600">Loading product…</p>
      <div aria-hidden="true" class="grid gap-5 motion-safe:animate-pulse md:grid-cols-2">
        <div class="aspect-square rounded-3xl bg-warm-100" />
        <div class="h-52 rounded-3xl bg-warm-100" />
      </div>
    </div>

    <section v-else-if="unavailable" v-reveal class="rounded-3xl border border-warm-200 bg-white px-6 py-12 text-center shadow-card">
      <h1 class="text-2xl font-bold text-stone-900">Product unavailable</h1>
      <p class="mt-2 text-sm text-stone-600">This product could not be found in the marketplace.</p>
      <NuxtLink to="/marketplace" class="mt-5 inline-block font-semibold text-brand-700 hover:underline">Browse products</NuxtLink>
    </section>

    <section v-else-if="status === 'error' || !product" v-reveal class="rounded-3xl border border-warm-200 bg-white px-6 py-12 text-center shadow-card">
      <h1 class="text-2xl font-bold text-stone-900">Product could not load</h1>
      <p role="alert" class="mt-2 text-sm text-stone-600">Please try again in a moment.</p>
      <BaseButton class="mt-5" @click="refresh()">Try again</BaseButton>
    </section>

    <article v-else class="space-y-6 sm:space-y-8">
      <div v-reveal class="grid items-start gap-5 md:grid-cols-2 lg:gap-8">
        <MarketplaceProductImage
          :src="product.imageUrl"
          :alt="product.name"
          class="aspect-[5/4] w-full rounded-3xl border border-warm-200"
          eager
          contain
        />

        <section class="min-w-0 space-y-5 rounded-3xl border border-warm-200 bg-white p-5 shadow-card sm:p-7" aria-labelledby="listing-name">
          <div>
            <p class="mb-2 text-sm font-bold text-brand-700 [overflow-wrap:anywhere]">By {{ product.sellerName }}</p>
            <h1 id="listing-name" class="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl [overflow-wrap:anywhere]">{{ product.name }}</h1>
            <p v-if="product.subtitle" class="mt-2 text-stone-600 [overflow-wrap:anywhere]">{{ product.subtitle }}</p>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warm-200 bg-warm-50 p-4">
            <p class="text-2xl font-bold tabular-nums text-stone-900 sm:text-3xl">{{ formatProductPrice(product.priceCents) }}</p>
            <span
              class="rounded-full border px-2.5 py-1 text-xs font-semibold"
              :class="product.inStock ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-warm-200 bg-warm-100 text-stone-700'"
            >
              <template v-if="product.type === 'service'">{{ product.inStock ? 'Available' : 'Unavailable' }}</template>
              <template v-else>{{ product.inStock ? 'In stock' : 'Out of stock' }}</template>
            </span>
          </div>
          <dl class="grid grid-cols-2 gap-3 [overflow-wrap:anywhere]">
            <div>
              <dt class="text-xs font-medium text-stone-500">Category</dt>
              <dd class="mt-1 text-sm font-semibold text-stone-900">{{ product.category }}</dd>
            </div>
            <div>
              <dt class="text-xs font-medium text-stone-500">Suitable for</dt>
              <dd class="mt-1 text-sm font-semibold text-stone-900">{{ petTypes[product.petType] }}</dd>
            </div>
          </dl>
          <div class="space-y-3 border-t border-warm-200 pt-5">
            <BaseButton variant="primary" class="w-full" :disabled="!authReady || product.type === 'service' || !product.inStock || (isAuthenticated && !isCustomer)" @click="cart.add(favorites.toCartProduct(listingItem()))">
              {{ product.type === 'service' ? 'Book service' : 'Add to cart' }}
            </BaseButton>
            <div class="grid gap-2 min-[420px]:grid-cols-2">
              <BaseButton :disabled="!authReady || product.type === 'service' || (isAuthenticated && !isCustomer)" :aria-pressed="favorites.isFavorite(product.id)" @click="favorites.toggleFavorite(listingItem())">
                {{ favorites.isFavorite(product.id) ? 'Remove from favorites' : 'Save to favorites' }}
              </BaseButton>
              <BaseButton
                :disabled="!authReady || (isAuthenticated && !isCustomer)"
                :aria-expanded="messageOpen"
                aria-controls="message-seller-panel"
                @click="openMessageSeller"
              >
                Message seller
              </BaseButton>
            </div>
            <div v-if="messageOpen && (!isAuthenticated || isCustomer)" id="message-seller-panel" class="motion-safe:animate-reveal-up">
              <MarketplaceMessageSellerForm
                :product-id="product.id"
                :product-name="product.name"
                :seller-name="product.sellerName"
                @close="messageOpen = false"
              />
            </div>
            <p id="listing-actions-status" class="text-sm text-stone-600">
              <template v-if="product.type === 'service'">Online booking is currently unavailable.</template>
              <template v-if="authReady && isAuthenticated && !isCustomer">Seller messaging is for customer accounts.</template>
            </p>
          </div>
        </section>
      </div>

      <section v-if="product.description" v-reveal class="rounded-3xl border border-warm-200 bg-white p-5 shadow-card sm:p-7" aria-labelledby="product-description">
        <h2 id="product-description" class="text-xl font-bold text-stone-900">About this {{ product.type }}</h2>
        <p class="mt-2 max-w-prose whitespace-pre-line text-sm leading-relaxed text-stone-700 [overflow-wrap:anywhere]">{{ product.description }}</p>
      </section>

      <MarketplaceRelatedProducts :key="product.id" :product="product" />
    </article>
  </div>
</template>
