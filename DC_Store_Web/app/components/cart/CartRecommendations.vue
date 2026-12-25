<script setup lang="ts">
import { formatMoney, useCart } from '~/composables/cart/useCart'
import type { Recommendation } from '~/types/storefront'

const { items, add } = useCart()
// Real in-stock catalog products (public API), not mock ids the cart API would reject.
const { data: catalog } = useCatalog().list({ type: 'product', sort: 'newest', page: 1, pageSize: 12 })
const recommendations = computed<Recommendation[]>(() => (catalog.value?.items ?? [])
  .filter(product => product.inStock && !items.value.some(item => item.id === product.id))
  .slice(0, 3)
  .map(product => ({
    id: product.id,
    name: product.name,
    shortDescription: product.subtitle || product.category,
    description: product.subtitle,
    priceCents: product.priceCents,
    image: product.imageUrl ?? '',
    badges: ['In Stock'],
    merchantId: product.sellerName,
    petId: 'unassigned',
  })))
function addRecommendation({ shortDescription: _shortDescription, ...product }: Recommendation) {
  return add(product)
}
</script>

<template>
  <section v-if="recommendations.length" aria-labelledby="recs-title">
    <h2 id="recs-title" class="mb-3 text-sm font-bold text-[#141b2b]">More products</h2>
    <div v-reveal.group class="grid gap-4 sm:grid-cols-3">
      <article v-for="rec in recommendations" :key="rec.id" class="project-card-link">
        <div class="project-card">
          <NuxtLink
            :to="`/marketplace/products/${rec.id}`"
            class="relative block overflow-hidden bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            <MarketplaceProductImage :src="rec.image" :alt="rec.name" class="aspect-[3/2] w-full object-cover" />
          </NuxtLink>
          <div class="flex flex-1 flex-col p-4 py-6 sm:p-5 sm:py-7">
            <NuxtLink :to="`/marketplace/products/${rec.id}`" class="focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600">
              <h3 class="line-clamp-2 text-base font-bold leading-snug text-stone-900 [overflow-wrap:anywhere]">{{ rec.name }}</h3>
            </NuxtLink>
            <p class="mt-2 line-clamp-2 text-xs leading-relaxed text-stone-600 sm:text-sm [overflow-wrap:anywhere]">
              {{ rec.merchantId }}<template v-if="rec.shortDescription"> · {{ rec.shortDescription }}</template>
            </p>
            <div class="mt-auto flex items-center justify-between gap-2 pt-8">
              <span class="text-sm font-extrabold tabular-nums text-stone-900">{{ formatMoney(rec.priceCents) }}</span>
              <button
                type="button"
                class="shrink-0 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-[#03045E] hover:bg-brand-100"
                :aria-label="`Add ${rec.name} to cart`"
                @click="addRecommendation(rec)"
              >+ Add</button>
            </div>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>