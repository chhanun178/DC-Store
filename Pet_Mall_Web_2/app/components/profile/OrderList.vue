<script setup lang="ts">
import type { CustomerOrder } from '~/types/customer-profile'
import { formatMoney } from '~/composables/cart/useCart'
import { formatProfileDate, orderStatuses } from '~/utils/customerProfile'

defineProps<{ orders: CustomerOrder[] }>()
</script>

<template>
  <ul class="divide-y divide-warm-200 rounded-xl border border-warm-200 bg-white">
    <li v-for="order in orders" :key="order.id" class="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-3 sm:px-5">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <p class="break-all text-sm font-bold">Order #{{ order.orderNumber }}</p>
          <span class="rounded-full px-2 py-0.5 text-xs font-semibold" :class="orderStatuses[order.status].classes">
            {{ orderStatuses[order.status].label }}
          </span>
        </div>
        <time :datetime="order.placedAt" class="text-xs text-stone-600">{{ formatProfileDate(order.placedAt) }}</time>
      </div>
      <div class="ml-auto flex items-center gap-3 sm:gap-5">
        <span class="text-sm font-bold">{{ formatMoney(order.totalCents) }}</span>
        <NuxtLink
          :to="`/profile/orders/${order.id}`"
          :aria-label="`View details for order #${order.orderNumber}`"
          class="rounded py-2 text-xs font-bold text-brand-800 hover:underline focus-visible:outline-brand-700"
        >View Details</NuxtLink>
      </div>
    </li>
  </ul>
</template>
