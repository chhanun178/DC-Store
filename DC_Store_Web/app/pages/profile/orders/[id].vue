<script setup lang="ts">
import { formatMoney } from '~/composables/cart/useCart'
import {
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  formatOrderDate,
  useCustomerOrders,
} from '~/composables/orders/useCustomerOrders'
import { useOrdersSocket } from '~/composables/orders/useOrdersSocket'
import type { CheckoutOrderStatus, CustomerOrderDetail } from '~/types/orders-api'
import { formatProfileDate, orderStatuses } from '~/utils/customerProfile'
import { apiErrorMessage } from '~/utils/shoppingApi'

definePageMeta({ layout: 'marketplace', middleware: ['customer-only'] })
useHead({ title: 'Order Details | DC Store' })

type LegacyOrDetailedOrder = CustomerOrderDetail & {
  items: Array<{
    id?: string
    name?: string
    productName?: string
    productSubtitle?: string
    imageUrl?: string | null
    category?: string
    unitPriceCents?: number
    quantity: number
    lineTotalCents: number
  }>
}

const route = useRoute()
const orderId = computed(() => String(route.params.id || ''))
const { getOrder, cancelOrder } = useCustomerOrders()
const { connected, onUpdate } = useOrdersSocket()

const order = ref<LegacyOrDetailedOrder | null>(null)
const loading = ref(true)
const error = ref('')
const showCancelForm = ref(false)
const cancelReason = ref('')
const cancelling = ref(false)
const actionFeedback = ref<{ ok: boolean, message: string } | null>(null)

const isRichOrder = computed(() => Boolean(order.value?.events || order.value?.fulfillment))

async function loadOrder(silent = false) {
  if (!orderId.value) return
  if (!silent) loading.value = true
  error.value = ''
  try {
    order.value = (await getOrder(orderId.value)) as LegacyOrDetailedOrder
  } catch (err) {
    error.value = apiErrorMessage(err, 'This order could not be loaded.')
  } finally {
    loading.value = false
  }
}

const progressSteps = computed<Array<{ status: CheckoutOrderStatus, label: string }>>(() => {
  if (!order.value) return []
  return order.value.fulfillment === 'pickup'
    ? [
        { status: 'PLACED', label: 'Placed' },
        { status: 'PACKING', label: 'Packing' },
        { status: 'READY_FOR_PICKUP', label: 'Ready' },
        { status: 'COMPLETED', label: 'Picked Up' },
      ]
    : [
        { status: 'PLACED', label: 'Placed' },
        { status: 'PACKING', label: 'Packing' },
        { status: 'SHIPPED', label: 'Shipped' },
        { status: 'COMPLETED', label: 'Delivered' },
      ]
})

const currentStepIndex = computed(() => {
  if (!order.value || order.value.status === 'CANCELLED') return -1
  return progressSteps.value.findIndex((s) => s.status === order.value?.status)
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
    description: '',
  }
}

async function handleCancel() {
  if (!order.value || cancelling.value) return
  cancelling.value = true
  actionFeedback.value = null
  try {
    order.value = (await cancelOrder(
      order.value.id,
      cancelReason.value.trim() || undefined,
    )) as LegacyOrDetailedOrder
    showCancelForm.value = false
    cancelReason.value = ''
    actionFeedback.value = {
      ok: true,
      message: 'Order cancelled and item inventory has been restored.',
    }
  } catch (err) {
    actionFeedback.value = {
      ok: false,
      message: apiErrorMessage(err, 'This order can no longer be cancelled.'),
    }
    await loadOrder(true)
  } finally {
    cancelling.value = false
  }
}

let pollTimer: ReturnType<typeof setInterval> | null = null
let unsubscribeSocket: (() => void) | null = null

onMounted(async () => {
  await loadOrder()
  unsubscribeSocket = onUpdate((ev) => {
    if (ev.orderId === orderId.value) void loadOrder(true)
  })
  pollTimer = setInterval(() => {
    if (order.value && isRichOrder.value && order.value.status !== 'COMPLETED' && order.value.status !== 'CANCELLED') {
      void loadOrder(true)
    }
  }, 10_000)
})

onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer)
  unsubscribeSocket?.()
})
</script>

<template>
  <div class="mx-auto max-w-[1040px] space-y-5 py-3">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <NuxtLink to="/profile/orders" class="text-sm font-bold text-brand-800 hover:underline">
        ← Order History
      </NuxtLink>

      <span
        v-if="order && isRichOrder"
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
    </div>

    <p v-if="loading" role="status" class="rounded-xl bg-white shadow-card p-4 text-sm text-stone-600">
      Loading this order…
    </p>

    <div v-else-if="error && !order" role="alert" class="rounded-xl bg-white shadow-card p-4 text-sm">
      <p class="mb-2 text-red-700">{{ error }}</p>
      <UiBaseButton @click="loadOrder()">Try again</UiBaseButton>
    </div>

    <template v-else-if="order">
      <div
        v-if="actionFeedback"
        role="status"
        class="rounded-2xl border p-4 text-sm font-medium"
        :class="actionFeedback.ok
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-red-200 bg-red-50 text-red-900'"
      >
        {{ actionFeedback.message }}
      </div>

      <div :class="isRichOrder ? 'grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]' : ''">
        <div class="space-y-5">
          <section class="rounded-2xl bg-white p-5 sm:p-6 shadow-card">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div class="flex flex-wrap items-center gap-2.5">
                  <h1 class="break-all text-2xl font-bold tracking-tight text-petdark">
                    Order #{{ order.orderNumber }}
                  </h1>
                  <span
                    data-testid="order-status-badge"
                    class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold"
                    :class="statusMeta(order.status).badgeClass"
                  >
                    <span class="h-1.5 w-1.5 rounded-full" :class="statusMeta(order.status).dotClass" />
                    {{ statusMeta(order.status).label }}
                  </span>
                </div>
                <p class="mt-1 text-xs text-stone-500">
                  <template v-if="order.seller?.name">
                    Sold by <span class="font-semibold text-stone-700">{{ order.seller.name }}</span> •
                  </template>
                  Placed {{ isRichOrder ? formatOrderDate(order.placedAt) : formatProfileDate(order.placedAt) }}
                </p>
                <p v-if="statusMeta(order.status).description" class="mt-1 text-xs text-stone-600">
                  {{ statusMeta(order.status).description }}
                </p>
              </div>

              <button
                v-if="isRichOrder"
                type="button"
                @click="loadOrder(true)"
                class="inline-flex h-8 items-center justify-center rounded-lg border border-warm-200 bg-warm-50 px-3 text-xs font-bold text-stone-700 hover:bg-white"
              >
                Refresh Status
              </button>
            </div>

            <div v-if="isRichOrder && order.status !== 'CANCELLED'" class="mt-5">
              <div class="grid grid-cols-4 gap-2">
                <div v-for="(step, idx) in progressSteps" :key="step.status" class="space-y-1.5">
                  <div
                    class="h-2 rounded-full transition-colors"
                    :class="idx <= currentStepIndex ? 'bg-brand-600' : 'bg-warm-200'"
                  />
                  <p
                    class="text-[11px] font-bold"
                    :class="idx <= currentStepIndex ? 'text-[#141b2b]' : 'text-stone-400'"
                  >
                    {{ step.label }}
                  </p>
                </div>
              </div>
            </div>

            <div
              v-else-if="order.status === 'CANCELLED'"
              class="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs text-stone-700"
            >
              <p class="font-bold text-stone-900">Order Cancelled</p>
              <p class="mt-0.5">Reason: {{ order.cancelReason || 'Cancelled' }}</p>
            </div>
          </section>

          <section aria-label="Order items" class="rounded-2xl bg-white p-5 sm:p-6 shadow-card">
            <h2 class="text-base font-bold text-[#141b2b]">Items</h2>
            <ul v-if="order.items.length" class="mt-3 divide-y divide-warm-200">
              <li
                v-for="(item, idx) in order.items"
                :key="item.id || idx"
                class="flex items-center gap-4 py-3.5 first:pt-1 last:pb-1"
              >
                <StorefrontPhoto
                  v-if="isRichOrder"
                  :src="item.imageUrl || ''"
                  :alt="item.productName || item.name || 'Item'"
                  class="h-14 w-14 shrink-0 rounded-xl border border-warm-200"
                />
                <div class="min-w-0 flex-1">
                  <p class="break-words text-sm font-semibold text-[#141b2b]">
                    {{ item.productName || item.name }}
                  </p>
                  <p class="text-xs text-stone-500">
                    Qty {{ item.quantity }}
                    <template v-if="item.unitPriceCents !== undefined">
                      × {{ formatMoney(item.unitPriceCents) }}
                    </template>
                    <template v-if="item.category"> • {{ item.category }}</template>
                  </p>
                </div>
                <span class="shrink-0 text-sm font-bold text-[#141b2b]">
                  {{ formatMoney(item.lineTotalCents) }}
                </span>
              </li>
            </ul>
            <p v-else class="mt-2 text-sm text-stone-600">Item details are unavailable for this order.</p>

            <div
              v-if="!isRichOrder"
              class="mt-3 flex justify-between gap-4 border-t border-warm-200 pt-4 text-sm font-bold"
            >
              <span>Order total</span>
              <span>{{ formatMoney(order.totalCents) }}</span>
            </div>
          </section>

          <section v-if="order.events?.length" class="rounded-2xl bg-white p-5 sm:p-6 shadow-card">
            <h2 class="text-base font-bold text-[#141b2b]">Status Updates</h2>
            <ol class="mt-4 space-y-3.5">
              <li
                v-for="ev in [...order.events].reverse()"
                :key="ev.id"
                class="flex items-start gap-3"
              >
                <span
                  class="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                  :class="statusMeta(ev.status).dotClass"
                />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-bold text-[#141b2b]">{{ statusMeta(ev.status).label }}</span>
                    <span class="text-[11px] text-stone-400">{{ formatOrderDate(ev.createdAt) }}</span>
                  </div>
                  <p class="mt-0.5 text-xs text-stone-600">{{ ev.note }}</p>
                </div>
              </li>
            </ol>
          </section>
        </div>

        <aside v-if="isRichOrder" class="space-y-5">
          <section class="rounded-2xl bg-white p-5 sm:p-6 shadow-card space-y-3">
            <h2 class="text-base font-bold text-[#141b2b]">
              {{ order.fulfillment === 'pickup' ? 'Store Pickup Details' : 'Delivery Address' }}
            </h2>

            <div v-if="order.fulfillment === 'courier' && order.deliveryAddress" class="text-xs text-stone-600 space-y-1">
              <p class="text-sm font-bold text-[#141b2b]">{{ order.deliveryAddress.fullName }}</p>
              <p>{{ order.deliveryAddress.phone }}</p>
              <p>{{ order.deliveryAddress.line1 }}</p>
              <p v-if="order.deliveryAddress.line2">{{ order.deliveryAddress.line2 }}</p>
              <p>
                {{
                  [
                    [order.deliveryAddress.city, order.deliveryAddress.region].filter(Boolean).join(', '),
                    order.deliveryAddress.postalCode,
                  ].filter(Boolean).join(' ')
                }}
              </p>
            </div>

            <div v-else-if="order.pickupDetails" class="text-xs text-stone-600 space-y-1">
              <p class="text-sm font-bold text-[#141b2b]">{{ order.pickupDetails.contactName }}</p>
              <p>{{ order.pickupDetails.contactPhone }}</p>
              <p v-if="order.pickupDetails.pickupWindow" class="pt-1 font-semibold text-[#141b2b]">
                Window: {{ order.pickupDetails.pickupWindow }}
              </p>
            </div>

            <div v-if="order.notes" class="border-t border-warm-200 pt-3 text-xs text-stone-600">
              <span class="block font-semibold text-stone-700">Customer Notes</span>
              <p class="mt-0.5">{{ order.notes }}</p>
            </div>
          </section>

          <section class="rounded-2xl bg-white p-5 sm:p-6 shadow-card">
            <h2 class="text-base font-bold text-[#141b2b]">Payment Summary</h2>
            <p class="mt-1 text-xs text-stone-500">
              {{ PAYMENT_METHOD_LABELS[order.paymentMethod] }} •
              <span :class="order.paymentStatus === 'PAID' ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'">
                {{ order.paymentStatus }}
              </span>
            </p>

            <dl class="mt-4 space-y-2 text-xs">
              <div class="flex justify-between">
                <dt class="text-stone-500">Items subtotal</dt>
                <dd class="font-semibold text-[#141b2b]">{{ formatMoney(order.subtotalCents) }}</dd>
              </div>
              <div v-if="order.discountCents > 0" class="flex justify-between">
                <dt class="text-stone-500">
                  Discount <template v-if="order.couponCode">({{ order.couponCode }})</template>
                </dt>
                <dd class="font-semibold text-emerald-600">−{{ formatMoney(order.discountCents) }}</dd>
              </div>
              <div class="flex justify-between">
                <dt class="text-stone-500">Shipping</dt>
                <dd class="font-semibold text-[#141b2b]">
                  {{ order.shippingCents === 0 ? 'Free' : formatMoney(order.shippingCents) }}
                </dd>
              </div>
              <div class="flex justify-between">
                <dt class="text-stone-500">Packaging</dt>
                <dd class="font-semibold text-[#141b2b]">{{ formatMoney(order.packagingCents) }}</dd>
              </div>
              <div class="flex justify-between">
                <dt class="text-stone-500">Tax</dt>
                <dd class="font-semibold text-[#141b2b]">{{ formatMoney(order.taxCents) }}</dd>
              </div>
            </dl>

            <div class="mt-4 flex items-baseline justify-between border-t border-warm-200 pt-3">
              <span class="text-sm font-bold text-[#141b2b]">Order Total</span>
              <span class="text-xl font-bold text-[#141b2b]">{{ formatMoney(order.totalCents) }}</span>
            </div>
          </section>

          <section v-if="order.canCancel" class="rounded-2xl bg-white p-5 sm:p-6 shadow-card">
            <h2 class="text-sm font-bold text-[#141b2b]">Need to cancel?</h2>
            <p class="mt-1 text-xs text-stone-500">
              You can cancel while this order is still being prepared. Stock is restored automatically.
            </p>

            <button
              v-if="!showCancelForm"
              type="button"
              data-testid="open-cancel-order"
              @click="showCancelForm = true"
              class="mt-4 inline-flex h-10 w-full items-center justify-center rounded-xl border border-red-200 bg-red-50 text-xs font-bold text-red-700 hover:bg-red-100 transition-colors"
            >
              Cancel Order
            </button>

            <div v-else class="mt-4 space-y-3">
              <input
                v-model="cancelReason"
                type="text"
                maxlength="200"
                placeholder="Optional cancellation reason"
                class="h-10 w-full rounded-xl border border-warm-200 bg-[#F5F5F7] px-3 text-xs text-[#141b2b] focus:border-brand-600 focus:bg-white focus:outline-none"
              >
              <div class="flex gap-2">
                <button
                  type="button"
                  data-testid="confirm-cancel-order"
                  :disabled="cancelling"
                  @click="handleCancel"
                  class="flex-1 h-10 rounded-xl bg-red-600 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {{ cancelling ? 'Cancelling…' : 'Confirm Cancel' }}
                </button>
                <button
                  type="button"
                  @click="showCancelForm = false"
                  class="h-10 rounded-xl border border-warm-200 px-3.5 text-xs font-semibold text-stone-600 hover:bg-warm-50"
                >
                  Keep Order
                </button>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </template>
  </div>
</template>
