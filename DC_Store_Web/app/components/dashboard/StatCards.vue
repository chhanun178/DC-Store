<script setup lang="ts">
import { formatMoney } from '~/composables/cart/useCart'
import { useOrders } from '~/composables/useOrders'

const { orders, counts, loadOrders } = useOrders()

onMounted(() => {
  void loadOrders()
})

const todaysGrossCents = computed(() => {
  const startOfDay = new Date()
  startOfDay.setHours(0, 0, 0, 0)
  return orders.value
    .filter((o) => o.status !== 'Cancelled' && new Date(o.placedAt).getTime() >= startOfDay.getTime())
    .reduce((sum, o) => sum + Math.round(o.pricing.subtotal * 100), 0)
})
</script>

<template>
  <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
    <div class="bg-white rounded-2xl p-5 shadow-card hover:shadow-card-hover transition-all">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-stone-500">Today's Gross Sales</span>
        <div class="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200/60 flex items-center justify-center">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <rect x="2" y="6" width="20" height="12" rx="2" />
            <circle cx="12" cy="12" r="2.5" />
            <path d="M6 12h.01M18 12h.01" />
          </svg>
        </div>
      </div>
      <div class="mt-3">
        <div class="text-2xl font-extrabold tracking-tight text-stone-900">
          {{ formatMoney(todaysGrossCents) }}
        </div>
      </div>
    </div>

    <div class="bg-white rounded-2xl p-5 shadow-card hover:shadow-card-hover transition-all">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-stone-500">Pending Fulfillment</span>
        <div class="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 border border-blue-200/60 flex items-center justify-center">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        </div>
      </div>
      <div class="mt-3">
        <div class="text-2xl font-extrabold tracking-tight text-stone-900">
          {{ counts.needsPacking + counts.readyPickup }}
        </div>
      </div>
    </div>

    <div class="bg-white rounded-2xl p-5 shadow-card hover:shadow-card-hover transition-all">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-stone-500">In Transit</span>
        <div class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 border border-sky-200/60 flex items-center justify-center">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
            <path stroke-linecap="round" stroke-linejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1" />
          </svg>
        </div>
      </div>
      <div class="mt-3">
        <div class="text-2xl font-extrabold tracking-tight text-stone-900">
          {{ counts.shipped }}
        </div>
      </div>
    </div>

    <div class="bg-white rounded-2xl p-5 shadow-card hover:shadow-card-hover transition-all">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-stone-500">Completed Orders</span>
        <div class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/60 flex items-center justify-center">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
      </div>
      <div class="mt-3">
        <div class="text-2xl font-extrabold tracking-tight text-stone-900">
          {{ counts.completed }}
        </div>
      </div>
    </div>
  </div>
</template>
