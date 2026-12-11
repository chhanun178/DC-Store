<script setup lang="ts">
import { formatMoney } from '~/composables/cart/useCart'
import { useCustomerData } from '~/composables/useCustomerData'
import type { CustomerOrderDetails } from '~/types/customer-profile'
import { CUSTOMER_ORDERS_API, formatProfileDate, orderStatuses } from '~/utils/customerProfile'

definePageMeta({ layout: 'marketplace', middleware: ['customer-only'] })
useHead({ title: 'Order Details | PetMall' })

const route = useRoute()
const { data: order, error, loading, load } = useCustomerData<CustomerOrderDetails>(
  () => `${CUSTOMER_ORDERS_API}/${encodeURIComponent(String(route.params.id))}`, 'This order could not be loaded.',
)
</script>

<template>
  <div class="mx-auto max-w-[960px] space-y-4 py-3">
    <NuxtLink v-reveal="'fade'" to="/profile/orders" class="text-sm font-bold text-brand-800 hover:underline">← Order History</NuxtLink>
    <h1 v-reveal="'text'" class="break-all text-2xl font-bold tracking-tight text-petdark">{{ order ? `Order #${order.orderNumber}` : 'Order Details' }}</h1>
    <p v-if="loading" role="status" class="rounded-xl border border-warm-200 bg-white p-4 text-sm text-stone-600">Loading this order…</p>
    <div v-else-if="error" role="alert" class="rounded-xl border border-warm-200 bg-white p-4 text-sm">
      <p class="mb-2 text-red-700">{{ error }}</p>
      <UiBaseButton @click="load">Try again</UiBaseButton>
    </div>
    <section v-else-if="order" v-reveal aria-label="Order summary" class="space-y-4 rounded-xl border border-warm-200 bg-white p-4 sm:p-6">
      <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
        <time :datetime="order.placedAt" class="text-stone-600">{{ formatProfileDate(order.placedAt) }}</time>
        <span class="rounded-full px-2 py-0.5 text-xs font-semibold" :class="orderStatuses[order.status].classes">{{ orderStatuses[order.status].label }}</span>
      </div>
      <ul v-if="order.items.length" class="divide-y divide-warm-200 border-t border-warm-200">
        <li v-for="(item, index) in order.items" :key="index" class="flex justify-between gap-4 py-3 text-sm">
          <div class="min-w-0">
            <p class="break-words font-semibold">{{ item.name }}</p>
            <p class="text-xs text-stone-600">Quantity {{ item.quantity }}</p>
          </div>
          <span class="shrink-0">{{ formatMoney(item.lineTotalCents) }}</span>
        </li>
      </ul>
      <p v-else class="text-sm text-stone-600">Item details are unavailable for this order.</p>
      <div class="flex justify-between gap-4 border-t border-warm-200 pt-4 text-sm font-bold">
        <span>Order total</span>
        <span>{{ formatMoney(order.totalCents) }}</span>
      </div>
    </section>
  </div>
</template>
