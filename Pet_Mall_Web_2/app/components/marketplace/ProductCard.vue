<script setup lang="ts">
import type { CatalogProduct } from '~/types/catalog'
import { formatProductPrice } from '~/utils/formatProductPrice'

defineProps<{ product: CatalogProduct }>()
</script>

<template>
  <NuxtLink
    :to="`/marketplace/products/${product.id}`"
    class="project-card-link focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
  >
    <div class="project-card border border-stone-200/70">
      <div class="relative overflow-hidden bg-stone-100">
        <MarketplaceProductImage :src="product.imageUrl" alt="" class="aspect-[3/2] w-full object-cover" />
      </div>
      <div class="flex flex-1 flex-col p-4 py-6 sm:p-5 sm:py-7">
        <h3 class="line-clamp-2 text-base font-bold leading-snug text-stone-900 [overflow-wrap:anywhere]">
          {{ product.name }}
        </h3>
        <p class="mt-2 line-clamp-2 text-xs leading-relaxed text-stone-600 sm:text-sm [overflow-wrap:anywhere]">
          {{ product.sellerName }}<template v-if="product.subtitle"> · {{ product.subtitle }}</template>
        </p>
        <div class="mt-auto flex items-center justify-between gap-2 pt-8">
          <div class="flex items-center gap-2">
            <p class="text-sm font-extrabold tabular-nums text-stone-900">
              {{ formatProductPrice(product.priceCents) }}
            </p>
            <span v-if="!product.inStock" class="text-xs font-medium text-stone-500">
              {{ product.type === 'service' ? 'Unavailable' : 'Out of stock' }}
            </span>
          </div>
          <span class="shrink-0 text-xs font-semibold text-[#9d4300] sm:text-sm">
            View Details
          </span>
        </div>
      </div>
    </div>
  </NuxtLink>
</template>
