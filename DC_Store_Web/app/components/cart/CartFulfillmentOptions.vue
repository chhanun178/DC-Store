<script setup lang="ts">
import { formatMoney, useCart } from '~/composables/cart/useCart'
import type { FulfillmentId } from '~/types/storefront'

const { fulfillment, courierFeeCents } = useCart()

// Fees come from the server's pricing rules (GET /api/v1/shopping/pricing or the cart).
const options = computed<{ id: FulfillmentId, title: string, price: string }[]>(() => [
  {
    id: 'courier',
    title: 'Courier delivery',
    price: courierFeeCents.value === null ? '—' : formatMoney(courierFeeCents.value),
  },
  {
    id: 'pickup',
    title: 'Store Counter Pickup',
    price: 'Free',
  },
])
</script>

<template>
  <section aria-labelledby="fulfillment-title">
    <h2 id="fulfillment-title" class="mb-3 text-sm font-bold text-[#141b2b]">Fulfillment Preference</h2>
    <div class="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-labelledby="fulfillment-title">
      <button
        v-for="option in options"
        :key="option.id"
        type="button"
        role="radio"
        :aria-checked="fulfillment === option.id"
        class="flex items-start gap-3 rounded-2xl border bg-white p-4 text-left transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
        :class="fulfillment === option.id ? 'border-brand-500 ring-2 ring-brand-500/15 shadow-card-hover' : 'border-warm-200 hover:border-brand-300'"
        @click="fulfillment = option.id"
      >
        <span
          class="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2"
          :class="fulfillment === option.id ? 'border-brand-600' : 'border-warm-300'"
          aria-hidden="true"
        >
          <span v-if="fulfillment === option.id" class="h-2.5 w-2.5 rounded-full bg-brand-600" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="flex flex-wrap items-center gap-2">
            <span class="text-sm font-bold text-[#141b2b]">{{ option.title }}</span>
          </span>
        </span>
        <span class="shrink-0 text-sm font-bold" :class="option.price === 'Free' ? 'text-emerald-600' : 'text-[#141b2b]'">{{ option.price }}</span>
      </button>
    </div>
  </section>
</template>
