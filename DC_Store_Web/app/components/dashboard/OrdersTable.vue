<script setup lang="ts">
import { useOrders } from '~/composables/useOrders'

const { orders, counts, loading, loadOrders } = useOrders()
const recentOrders = computed(() => orders.value.slice(0, 5))

onMounted(() => {
  void loadOrders()
})

function badgeClass(status: string) {
  switch (status) {
    case 'Needs Packing':
    case 'Packed':
      return 'bg-amber-50 text-amber-800 border-amber-200'
    case 'Ready for Pickup':
      return 'bg-blue-50 text-blue-700 border-blue-200'
    case 'Shipped':
      return 'bg-sky-50 text-sky-800 border-sky-200'
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    case 'Cancelled':
      return 'bg-rose-50 text-rose-700 border-rose-200'
    default:
      return 'bg-stone-100 text-stone-700 border-stone-200'
  }
}
</script>

<template>
  <div class="bg-white rounded-2xl shadow-card overflow-hidden">
    <div class="p-5 sm:p-6 border-b border-warm-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-brand-50 border border-brand-200/60 flex items-center justify-center text-brand-600">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
          </svg>
        </div>
        <div>
          <h2 class="text-xl font-bold text-stone-900 leading-tight">Recent Incoming Orders</h2>
          <p class="text-sm text-stone-500">Live customer checkouts and fulfillment queue</p>
        </div>
      </div>

      <NuxtLink to="/orders" class="text-xs font-bold text-brand-600 hover:text-brand-700 transition-colors">
        View All ({{ counts.all }}) →
      </NuxtLink>
    </div>

    <div v-if="loading && !recentOrders.length" class="p-8 text-center text-sm text-stone-500">
      Loading recent orders…
    </div>

    <div v-else-if="!recentOrders.length" class="p-8 text-center text-sm text-stone-500">
      No orders yet. Incoming customer checkouts will appear here in real time.
    </div>

    <div v-else class="overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="bg-warm-50/70 border-b border-warm-200/80 text-xs font-bold uppercase tracking-wider text-stone-600">
            <th class="py-3 px-5 sm:px-6">Order ID &amp; Customer</th>
            <th class="py-3 px-4">Items Summary</th>
            <th class="py-3 px-4">Net Payout</th>
            <th class="py-3 px-4">Status</th>
            <th class="py-3 px-5 text-right">Manage</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-warm-100 text-sm">
          <tr v-for="order in recentOrders" :key="order.id" class="odd:bg-white even:bg-warm-50">
            <td class="py-4 px-5 sm:px-6">
              <div class="font-bold text-stone-900">{{ order.displayId }}</div>
              <div class="text-xs text-stone-500 mt-0.5">{{ order.customer.name }}</div>
            </td>
            <td class="py-4 px-4">
              <div class="font-semibold text-stone-900 text-sm">
                {{ order.items[0]?.name || 'Order items' }}
              </div>
              <div class="text-xs text-stone-500">
                {{ order.items.reduce((sum, i) => sum + i.quantity, 0) }} item(s) • {{ order.fulfillmentType }}
              </div>
            </td>
            <td class="py-4 px-4">
              <div class="font-bold text-stone-900">${{ order.pricing.payoutValue.toFixed(2) }}</div>
              <div class="text-xs font-medium text-emerald-600">{{ order.pricing.paymentMethod }}</div>
            </td>
            <td class="py-4 px-4">
              <span
                class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border"
                :class="badgeClass(order.status)"
              >
                {{ order.status }}
              </span>
            </td>
            <td class="py-4 px-5 text-right">
              <NuxtLink
                :to="{ path: '/orders', query: { q: order.displayId.replace('#', '') } }"
                class="inline-flex p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors"
                title="Manage order"
              >
                <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </NuxtLink>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
