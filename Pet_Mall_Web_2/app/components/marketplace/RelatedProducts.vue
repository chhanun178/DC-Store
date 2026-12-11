<script setup lang="ts">
import type { CatalogProductDetails } from '~/types/catalog'

const { product } = defineProps<{ product: CatalogProductDetails }>()
const query = { category: product.category, type: product.type, petType: product.petType }
const { data, status } = await useCatalog().list({ ...query, pageSize: 4 })
const related = computed(() => data.value?.items.filter(item => item.id !== product.id).slice(0, 3) ?? [])
</script>

<template>
  <section v-if="status === 'success' && related.length" class="space-y-4" aria-labelledby="related-listings">
    <div v-reveal="'text'" class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="related-listings" class="text-2xl font-bold tracking-tight text-stone-900">
        More {{ product.type === 'service' ? 'services' : 'products' }} in this category
      </h2>
      <NuxtLink
        :to="{ path: '/marketplace', query, hash: '#catalog' }"
        class="text-sm font-semibold text-brand-700 hover:underline"
      >
        View category
      </NuxtLink>
    </div>
    <ul v-reveal.group class="shelf-track -mx-6 -mb-7 grid snap-x snap-mandatory scroll-px-6 grid-flow-col gap-3 overflow-x-auto px-6 pb-12 pt-5 sm:gap-4">
      <li v-for="item in related" :key="item.id" class="relative min-w-0 snap-start hover:z-10">
        <MarketplaceProductCard :product="item" />
      </li>
    </ul>
  </section>
</template>
