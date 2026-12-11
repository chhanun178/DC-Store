<script setup lang="ts">
import { formatMoney, useCart } from '~/composables/cart/useCart'
import type { CartItem } from '~/types/storefront'

const props = defineProps<{ item: CartItem }>()
const { setQuantity, remove, saveForLater } = useCart()

const maxQuantity = computed(() => props.item.maxQuantity ?? 10)
</script>

<template>
  <article class="flex flex-col gap-4 py-5 first:pt-0 last:pb-0 sm:flex-row">
    <StorefrontPhoto :src="item.image" :alt="item.name" class="aspect-square w-full shrink-0 rounded-xl sm:w-28" />

    <div class="flex min-w-0 flex-1 flex-col gap-3">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div class="min-w-0">
          <h3 class="text-sm font-bold leading-snug text-[#141b2b] sm:text-base">{{ item.name }}</h3>
          <p class="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-500">{{ item.description }}</p>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <span
              v-for="badge in item.badges"
              :key="badge"
              class="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
            >{{ badge }}</span>
          </div>
        </div>
        <div class="shrink-0 sm:text-right">
          <div class="text-base font-bold text-[#141b2b]">{{ formatMoney(item.priceCents * item.quantity) }}</div>
          <div v-if="item.quantity > 1" class="text-[11px] text-stone-400">{{ formatMoney(item.priceCents) }} each</div>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center rounded-full border border-warm-200 bg-[#fdf8f6]" role="group" :aria-label="`Quantity for ${item.name}`">
          <button
            type="button"
            class="grid h-9 w-9 place-items-center rounded-full text-lg font-bold text-stone-600 hover:text-brand-600 disabled:opacity-30"
            :disabled="item.quantity <= 1"
            aria-label="Decrease quantity"
            @click="setQuantity(item.id, item.quantity - 1)"
          >−</button>
          <span class="w-7 text-center text-sm font-bold" aria-live="polite">{{ item.quantity }}</span>
          <button
            type="button"
            class="grid h-9 w-9 place-items-center rounded-full text-lg font-bold text-stone-600 hover:text-brand-600 disabled:opacity-30"
            :disabled="item.quantity >= maxQuantity"
            aria-label="Increase quantity"
            @click="setQuantity(item.id, item.quantity + 1)"
          >+</button>
        </div>

        <div class="flex items-center gap-4 text-xs font-semibold">
          <button type="button" class="text-stone-500 hover:text-brand-600" @click="saveForLater(item.id)">Save for Later</button>
          <button type="button" class="text-stone-500 hover:text-red-600" @click="remove(item.id)">Remove</button>
        </div>
      </div>

      <p v-if="item.issue" class="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800" role="status">{{ item.issue }}</p>

    </div>
  </article>
</template>
