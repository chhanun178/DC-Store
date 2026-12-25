<script setup lang="ts">
import { formatMoney } from '~/composables/cart/useCart'
import {
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  formatOrderDate,
  useCustomerOrders,
} from '~/composables/orders/useCustomerOrders'
import { useOrdersSocket } from '~/composables/orders/useOrdersSocket'
import type { CheckoutOrderStatus, CustomerOrderSummary } from '~/types/orders-api'
import { formatProfileDate, orderStatuses } from '~/utils/customerProfile'
import { apiErrorMessage } from '~/utils/shoppingApi'

definePageMeta({ layout: 'marketplace', middleware: ['customer-only'] })
useHead({ title: 'Order History | DC Store' })

const route = useRoute()
const page = computed(() => {
  const value = Number(route.query.page)
  return Number.isInteger(value) && value >= 1 && value <= 100_000 ? value : 1
})

const { listOrders } = useCustomerOrders()
const { connected, onUpdate } = useOrdersSocket()

const orders = ref<Array<CustomerOrderSummary & { status: string }>>([])
const hasMore = ref(false)
const loading = ref(true)
const refreshing = ref(false)
const error = ref('')
const activeFilter = ref<'ALL' | CheckoutOrderStatus>('ALL')
const searchQuery = ref('')

const filterTabs: Array<{ key: 'ALL' | CheckoutOrderStatus, label: string }> = [
  { key: 'ALL', label: 'All Orders' },
  { key: 'PLACED', label: 'Placed' },
  { key: 'PACKING', label: 'Packing' },
  { key: 'SHIPPED', label: 'Out for Delivery' },
  { key: 'READY_FOR_PICKUP', label: 'Ready for Pickup' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
]

async function fetchOrders(silent = false) {
  if (!silent) loading.value = true
  else refreshing.value = true
  error.value = ''
  try {
    const res = await listOrders(undefined, page.value)
    orders.value = res.orders
    hasMore.value = res.hasMore
  } catch (err) {
    error.value = apiErrorMessage(err, 'Your orders could not be loaded.')
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const filteredOrders = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return orders.value.filter((order) => {
    if (activeFilter.value !== 'ALL' && order.status !== activeFilter.value) {
      return false
    }
    if (!q) return true
    return (
      order.orderNumber.toLowerCase().includes(q) ||
      (order.seller?.name ?? '').toLowerCase().includes(q) ||
      (order.previewItems ?? []).some((item) => item.productName.toLowerCase().includes(q))
    )
  })
})

function statusMeta(status: string) {
  if (status in ORDER_STATUS_META) {
    return ORDER_STATUS_META[status as CheckoutOrderStatus]
  }
  const fallback = orderStatuses[status]
  return {
    label: fallback?.label ?? status,
    badgeClass: `${fallback?.classes ?? 'bg-warm-100 text-warm-800'} border-transparent`,
    dotClass: 'bg-brand-500',
  }
}

let pollTimer: ReturnType<typeof setInterval> | null = null
let unsubscribeSocket: (() => void) | null = null

function onFocusRefresh() {
  void fetchOrders(true)
}

watch(page, () => {
  void fetchOrders()
})

onMounted(async () => {
  await fetchOrders()
  unsubscribeSocket = onUpdate(() => {
    void fetchOrders(true)
  })
  pollTimer = setInterval(() => {
    void fetchOrders(true)
  }, 15_000)
  window.addEventListener('focus', onFocusRefresh)
})

onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer)
  unsubscribeSocket?.()
  window.removeEventListener('focus', onFocusRefresh)
})
</script>

<template>
  <div class="mx-auto max-w-[960px] space-y-5 py-3">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <NuxtLink v-reveal="'fade'" to="/profile" class="text-sm font-bold text-brand-800 hover:underline">
          ← Profile
        </NuxtLink>
        <h1 v-reveal="'text'" class="mt-1 text-2xl font-bold tracking-tight text-petdark">
          Order History
        </h1>
      </div>

      <div class="flex items-center gap-2">
        <span
          class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
          :class="connected
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
            : 'border-warm-200 bg-white text-stone-600'"
        >
          <span
            class="h-2 w-2 rounded-full"
            :class="connected ? 'bg-emerald-500 animate-pulse' : 'bg-stone-400'"
          />
          {{ connected ? 'Live updates active' : 'Auto-refresh on' }}
        </span>
        <button
          type="button"
          :disabled="refreshing"
          @click="fetchOrders(true)"
          class="inline-flex h-8 items-center justify-center rounded-lg border border-warm-200 bg-white px-3 text-xs font-bold text-stone-700 hover:bg-warm-50 disabled:opacity-60"
        >
          {{ refreshing ? 'Refreshing…' : 'Refresh' }}
        </button>
      </div>
    </div>

    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          v-for="tab in filterTabs"
          :key="tab.key"
          type="button"
          @click="activeFilter = tab.key"
          class="inline-flex shrink-0 items-center rounded-full border px-3 py-1 text-xs font-bold transition-colors"
          :class="activeFilter === tab.key
            ? 'border-petdark bg-petdark text-white'
            : 'border-warm-200 bg-white text-stone-600 hover:bg-warm-50'"
        >
          {{ tab.label }}
        </button>
      </div>

      <input
        v-model="searchQuery"
        type="search"
        placeholder="Search order #, shop, or item…"
        class="h-9 w-full sm:w-60 rounded-xl border border-warm-200 bg-white px-3 text-xs text-[#141b2b] placeholder:text-stone-400 focus:border-brand-600 focus:outline-none"
      >
    </div>

    <p v-if="loading" role="status" class="rounded-xl bg-white shadow-card p-4 text-sm text-stone-600">
      Loading your orders…
    </p>

    <div v-else-if="error" role="alert" class="rounded-xl bg-white shadow-card p-4 text-sm">
      <p class="mb-2 text-red-700">{{ error }}</p>
      <UiBaseButton @click="fetchOrders()">Try again</UiBaseButton>
    </div>

    <template v-else>
      <div v-if="filteredOrders.length" class="space-y-3">
        <article
          v-for="order in filteredOrders"
          :key="order.id"
          data-testid="customer-order-card"
          class="rounded-2xl bg-white p-4 sm:p-5 shadow-card"
        >
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-warm-200 pb-3">
            <div class="space-y-0.5">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-sm font-bold text-[#141b2b]">Order #{{ order.orderNumber }}</span>
                <span
                  class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                  :class="statusMeta(order.status).badgeClass"
                >
                  <span class="h-1.5 w-1.5 rounded-full" :class="statusMeta(order.status).dotClass" />
                  {{ statusMeta(order.status).label }}
                </span>
                <span
                  v-if="order.fulfillment"
                  class="rounded-full bg-warm-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600"
                >
                  {{ order.fulfillment === 'pickup' ? 'Store Pickup' : 'Courier' }}
                </span>
              </div>
              <p class="text-xs text-stone-500">
                <template v-if="order.seller?.name">
                  Sold by <span class="font-semibold text-stone-700">{{ order.seller.name }}</span> •
                </template>
                Placed {{ order.seller ? formatOrderDate(order.placedAt) : formatProfileDate(order.placedAt) }}
              </p>
            </div>

            <div class="text-right">
              <span class="text-base font-bold text-[#141b2b]">{{ formatMoney(order.totalCents) }}</span>
              <p v-if="order.paymentMethod" class="text-[11px] text-stone-500">
                {{ PAYMENT_METHOD_LABELS[order.paymentMethod] }} • {{ order.paymentStatus }}
              </p>
            </div>
          </div>

          <div class="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div v-if="order.previewItems?.length" class="flex items-center gap-3 min-w-0">
              <div class="flex -space-x-2 shrink-0">
                <StorefrontPhoto
                  v-for="(preview, idx) in order.previewItems"
                  :key="idx"
                  :src="preview.imageUrl || ''"
                  :alt="preview.productName"
                  class="h-11 w-11 shrink-0 rounded-xl border-2 border-white shadow-xs"
                />
              </div>
              <div class="min-w-0">
                <p class="text-xs font-semibold text-[#141b2b] truncate">
                  {{ order.previewItems.map((i) => `${i.quantity}× ${i.productName}`).join(', ') }}
                </p>
                <p class="text-[11px] text-stone-500">
                  {{ order.itemCount }} {{ order.itemCount === 1 ? 'item' : 'items' }}
                </p>
              </div>
            </div>

            <NuxtLink
              :to="`/profile/orders/${order.id}`"
              :aria-label="`View details for order #${order.orderNumber}`"
              class="ml-auto inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-warm-200 bg-warm-50 px-4 text-xs font-bold text-brand-800 hover:bg-brand-600 hover:border-brand-600 hover:text-white transition-colors"
            >
              View Details
            </NuxtLink>
          </div>
        </article>
      </div>

      <p v-else class="rounded-xl bg-white shadow-card p-6 text-sm text-stone-600">
        {{
          orders.length === 0
            ? page === 1
              ? 'You have no orders yet.'
              : 'There are no orders on this page.'
            : 'No orders match the current filter.'
        }}
      </p>

      <nav v-if="page > 1 || hasMore" aria-label="Order history pages" class="flex flex-wrap items-center justify-between gap-4 text-sm">
        <NuxtLink v-if="page > 1" :to="{ query: page > 2 ? { page: page - 1 } : {} }" class="font-bold text-brand-800 hover:underline">
          Previous page
        </NuxtLink>
        <span class="text-stone-600">Page {{ page }}</span>
        <NuxtLink v-if="hasMore && page < 100_000" :to="{ query: { page: page + 1 } }" class="font-bold text-brand-800 hover:underline">
          Next page
        </NuxtLink>
      </nav>
    </template>
  </div>
</template>
