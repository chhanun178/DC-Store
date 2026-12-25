<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'
import { formatMoney, useCart } from '~/composables/cart/useCart'
import { PAYMENT_METHOD_LABELS, useCustomerOrders } from '~/composables/orders/useCustomerOrders'
import type { CustomerProfileData } from '~/types/customer-profile'
import type { CheckoutResponse, FulfillmentMethod, PaymentMethod } from '~/types/orders-api'
import { PROFILE_API } from '~/utils/customerProfile'
import { apiErrorMessage } from '~/utils/shoppingApi'

definePageMeta({
  layout: 'marketplace',
  middleware: ['customer-only'],
})
useHead({ title: 'Checkout | DC Store' })

const { user, authorizedFetch } = useAuth()
const {
  items,
  itemCount,
  subtotalCents,
  shippingCents,
  packagingCents,
  taxCents,
  discountCents,
  totalCents,
  fulfillment,
  notes: cartNotes,
  appliedCoupon,
  canCheckout,
  loading: cartLoading,
  taxRatePercent,
  reload,
} = useCart()
const { checkout } = useCustomerOrders()

const selectedFulfillment = ref<FulfillmentMethod>(fulfillment.value)
const paymentMethod = ref<PaymentMethod>('card')

const deliveryForm = reactive({
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  region: '',
  postalCode: '',
})

const pickupForm = reactive({
  contactName: '',
  contactPhone: '',
  pickupWindow: 'Today, 2:00 PM – 5:00 PM',
})

const notes = ref('')
const fieldErrors = ref<Record<string, string>>({})
const submitError = ref('')
const submitting = ref(false)
const completed = ref<CheckoutResponse | null>(null)

const pickupWindows = [
  'Today, 2:00 PM – 5:00 PM',
  'Tomorrow, 10:00 AM – 1:00 PM',
  'Tomorrow, 2:00 PM – 6:00 PM',
]

function prefillFromProfile(profileData?: CustomerProfileData | null) {
  const defaultName = profileData?.profile?.fullName || user.value?.customerProfile?.fullName || ''
  const defaultPhone = profileData?.profile?.phone || user.value?.phone || ''
  if (!deliveryForm.fullName && defaultName) deliveryForm.fullName = defaultName
  if (!deliveryForm.phone && defaultPhone) deliveryForm.phone = defaultPhone
  if (!pickupForm.contactName && defaultName) pickupForm.contactName = defaultName
  if (!pickupForm.contactPhone && defaultPhone) pickupForm.contactPhone = defaultPhone
  if (!notes.value && cartNotes.value) notes.value = cartNotes.value

  const defaultAddr =
    profileData?.addresses?.find((a) => a.isDefault) ?? profileData?.addresses?.[0]
  if (defaultAddr) {
    if (!deliveryForm.fullName && defaultAddr.recipient) deliveryForm.fullName = defaultAddr.recipient
    if (!deliveryForm.line1 && defaultAddr.line1) deliveryForm.line1 = defaultAddr.line1
    if (!deliveryForm.line2 && defaultAddr.line2) deliveryForm.line2 = defaultAddr.line2
    if (!deliveryForm.city && defaultAddr.city) deliveryForm.city = defaultAddr.city
    if (!deliveryForm.region && defaultAddr.region) deliveryForm.region = defaultAddr.region
    if (!deliveryForm.postalCode && defaultAddr.postalCode) {
      deliveryForm.postalCode = defaultAddr.postalCode
    }
  }
}

onMounted(async () => {
  await reload()
  selectedFulfillment.value = fulfillment.value
  prefillFromProfile()
  try {
    const profileData = await authorizedFetch<CustomerProfileData>(PROFILE_API)
    prefillFromProfile(profileData)
  } catch {
    // Non-blocking: profile defaults remain prefilled from auth session
  }
})

watch(user, () => prefillFromProfile())
watch(fulfillment, (next) => {
  selectedFulfillment.value = next
  if (next === 'pickup' && paymentMethod.value === 'cash_on_delivery') {
    paymentMethod.value = 'pay_on_pickup'
  } else if (next === 'courier' && paymentMethod.value === 'pay_on_pickup') {
    paymentMethod.value = 'cash_on_delivery'
  }
})

function switchFulfillment(next: FulfillmentMethod) {
  fulfillment.value = next
  selectedFulfillment.value = next
  fieldErrors.value = {}
  if (next === 'pickup' && paymentMethod.value === 'cash_on_delivery') {
    paymentMethod.value = 'pay_on_pickup'
  } else if (next === 'courier' && paymentMethod.value === 'pay_on_pickup') {
    paymentMethod.value = 'cash_on_delivery'
  }
}

const merchantGroups = computed(() => {
  const map = new Map<string, { sellerName: string, lines: typeof items.value }>()
  for (const item of items.value) {
    const key = item.merchantId || item.merchantName
    let group = map.get(key)
    if (!group) {
      group = { sellerName: item.merchantName || 'DC Store Partner', lines: [] }
      map.set(key, group)
    }
    group.lines.push(item)
  }
  return [...map.values()]
})

const paymentOptions = computed(() => {
  if (selectedFulfillment.value === 'pickup') {
    return [
      {
        value: 'card' as const,
        title: 'Credit or Debit Card',
        subtitle: 'Instant confirmation before pickup',
      },
      {
        value: 'pay_on_pickup' as const,
        title: 'Pay at Store Pickup',
        subtitle: 'Settle by card or cash at the counter',
      },
    ]
  }
  return [
    {
      value: 'card' as const,
      title: 'Credit or Debit Card',
      subtitle: 'Instant payment authorization',
    },
    {
      value: 'cash_on_delivery' as const,
      title: 'Cash on Delivery',
      subtitle: 'Pay the courier when your order arrives',
    },
  ]
})

function validateForm(): boolean {
  const errs: Record<string, string> = {}
  const phoneOk = (val: string) => /^[+\d()\s-]{6,24}$/.test(val.trim())

  if (selectedFulfillment.value === 'courier') {
    if (deliveryForm.fullName.trim().length < 2) errs.fullName = 'Enter the recipient full name.'
    if (!phoneOk(deliveryForm.phone)) errs.phone = 'Enter a valid phone number.'
    if (deliveryForm.line1.trim().length < 3) errs.line1 = 'Enter the street address.'
    if (deliveryForm.city.trim().length < 2) errs.city = 'Enter the city or town.'
  } else {
    if (pickupForm.contactName.trim().length < 2) errs.contactName = 'Enter the pickup contact name.'
    if (!phoneOk(pickupForm.contactPhone)) errs.contactPhone = 'Enter a valid phone number.'
  }

  fieldErrors.value = errs
  return Object.keys(errs).length === 0
}

async function submitOrder() {
  submitError.value = ''
  if (submitting.value || !canCheckout.value || items.value.length === 0) return
  if (!validateForm()) return

  submitting.value = true
  try {
    const trimmedNotes = notes.value.trim()
    const response = await checkout({
      fulfillment: selectedFulfillment.value,
      paymentMethod: paymentMethod.value,
      ...(selectedFulfillment.value === 'courier'
        ? {
            deliveryAddress: {
              fullName: deliveryForm.fullName.trim(),
              phone: deliveryForm.phone.trim(),
              line1: deliveryForm.line1.trim(),
              ...(deliveryForm.line2.trim() ? { line2: deliveryForm.line2.trim() } : {}),
              city: deliveryForm.city.trim(),
              ...(deliveryForm.region.trim() ? { region: deliveryForm.region.trim() } : {}),
              ...(deliveryForm.postalCode.trim()
                ? { postalCode: deliveryForm.postalCode.trim() }
                : {}),
            },
          }
        : {
            pickupDetails: {
              contactName: pickupForm.contactName.trim(),
              contactPhone: pickupForm.contactPhone.trim(),
              ...(pickupForm.pickupWindow.trim()
                ? { pickupWindow: pickupForm.pickupWindow.trim() }
                : {}),
            },
          }),
      ...(trimmedNotes ? { notes: trimmedNotes } : {}),
    })

    completed.value = response
    await reload()
    if (import.meta.client) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  } catch (err) {
    submitError.value = apiErrorMessage(
      err,
      'Unable to complete checkout. Please check your cart availability and try again.',
    )
    await reload()
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
    <!-- Order Confirmation -->
    <section
      v-if="completed"
      data-testid="checkout-confirmation"
      class="mx-auto max-w-3xl space-y-6"
    >
      <div class="rounded-2xl bg-white p-6 sm:p-8 shadow-card">
        <div class="flex flex-col sm:flex-row sm:items-center gap-4">
          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200">
            <svg class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-xs font-bold uppercase tracking-wider text-emerald-700">Order Confirmed</p>
            <h1 class="mt-0.5 text-2xl font-bold tracking-tight text-petdark">
              Thank you! Your order has been placed
            </h1>
            <p class="mt-1 text-sm text-stone-500">
              {{
                completed.summary.orderCount > 1
                  ? `Your cart was split cleanly across ${completed.summary.orderCount} shops for individual fulfillment.`
                  : 'We have sent your order details to the seller for confirmation.'
              }}
            </p>
          </div>
        </div>

        <div class="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-warm-200 bg-warm-50 p-4 text-xs">
          <div>
            <span class="block text-stone-500">Orders Created</span>
            <span class="mt-0.5 block text-sm font-bold text-[#141b2b]">
              {{ completed.summary.orderCount }}
            </span>
          </div>
          <div>
            <span class="block text-stone-500">Fulfillment</span>
            <span class="mt-0.5 block text-sm font-bold text-[#141b2b] capitalize">
              {{ completed.orders[0]?.fulfillment }}
            </span>
          </div>
          <div>
            <span class="block text-stone-500">Payment</span>
            <span class="mt-0.5 block text-sm font-bold text-[#141b2b]">
              {{ completed.orders[0] ? PAYMENT_METHOD_LABELS[completed.orders[0].paymentMethod] : 'Card' }}
            </span>
          </div>
          <div>
            <span class="block text-stone-500">Total Paid / Due</span>
            <span class="mt-0.5 block text-sm font-bold text-brand-700">
              {{ formatMoney(completed.summary.totalCents) }}
            </span>
          </div>
        </div>
      </div>

      <div class="space-y-4">
        <article
          v-for="order in completed.orders"
          :key="order.id"
          class="rounded-2xl bg-white p-5 sm:p-6 shadow-card"
        >
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-warm-200 pb-4">
            <div>
              <div class="flex items-center gap-2.5 flex-wrap">
                <span class="text-base font-bold text-[#141b2b]">{{ order.orderNumber }}</span>
                <span class="inline-flex items-center rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-700">
                  Order Placed
                </span>
                <span
                  class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                  :class="order.paymentStatus === 'PAID'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-800'"
                >
                  {{ order.paymentStatus === 'PAID' ? 'Paid' : 'Payment Pending' }}
                </span>
              </div>
              <p class="mt-1 text-xs text-stone-500">
                Sold by <span class="font-semibold text-stone-700">{{ order.seller.name }}</span>
              </p>
            </div>
            <div class="text-right">
              <span class="text-xs text-stone-500 block">Order Total</span>
              <span class="text-lg font-bold text-[#141b2b]">{{ formatMoney(order.totalCents) }}</span>
            </div>
          </div>

          <ul class="mt-4 divide-y divide-warm-100">
            <li v-for="item in order.items" :key="item.id" class="flex items-center justify-between gap-3 py-2.5 text-sm">
              <div class="min-w-0">
                <p class="font-semibold text-[#141b2b] truncate">{{ item.productName }}</p>
                <p class="text-xs text-stone-500">Qty {{ item.quantity }} × {{ formatMoney(item.unitPriceCents) }}</p>
              </div>
              <span class="font-semibold text-[#141b2b] shrink-0">{{ formatMoney(item.lineTotalCents) }}</span>
            </li>
          </ul>

          <div class="mt-4 flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-warm-200">
            <NuxtLink
              :to="`/profile/orders/${order.id}`"
              class="inline-flex h-9 items-center justify-center rounded-xl border border-warm-200 px-4 text-xs font-bold text-stone-700 hover:bg-warm-50 transition-colors"
            >
              Track & Manage Order
            </NuxtLink>
          </div>
        </article>
      </div>

      <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
        <NuxtLink
          to="/profile/orders"
          data-testid="view-all-orders"
          class="inline-flex h-11 items-center justify-center rounded-xl bg-brand-600 px-6 text-sm font-bold text-white shadow-soft hover:bg-brand-700 transition-colors"
        >
          View All My Orders
        </NuxtLink>
        <NuxtLink
          to="/"
          class="inline-flex h-11 items-center justify-center rounded-xl border border-warm-200 bg-white px-6 text-sm font-bold text-stone-700 hover:bg-warm-50 transition-colors"
        >
          Continue Shopping
        </NuxtLink>
      </div>
    </section>

    <!-- Checkout Flow -->
    <template v-else>
      <header class="mb-7">
        <div class="flex items-center gap-2 text-xs font-semibold text-stone-500">
          <NuxtLink to="/cart" class="hover:text-brand-600 transition-colors">Shopping Cart</NuxtLink>
          <span>/</span>
          <span class="text-[#141b2b]">Checkout</span>
        </div>
        <h1 class="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-petdark">
          Checkout
        </h1>
        <p class="mt-1 text-sm text-stone-500">
          Review your delivery or pickup preferences, confirm payment, and place your order.
        </p>
      </header>

      <div
        v-if="!cartLoading && items.length === 0"
        class="rounded-2xl bg-white p-10 text-center shadow-card"
      >
        <h2 class="text-lg font-bold text-[#141b2b]">Your cart is currently empty</h2>
        <p class="mt-1 text-sm text-stone-500">
          Add items to your cart before proceeding to checkout.
        </p>
        <div class="mt-5 flex flex-wrap justify-center gap-3">
          <NuxtLink
            to="/"
            class="inline-flex h-11 items-center justify-center rounded-xl bg-brand-600 px-6 text-sm font-bold text-white shadow-soft hover:bg-brand-700 transition-colors"
          >
            Browse Marketplace
          </NuxtLink>
          <NuxtLink
            to="/profile/orders"
            class="inline-flex h-11 items-center justify-center rounded-xl border border-warm-200 bg-white px-6 text-sm font-bold text-stone-700 hover:bg-warm-50 transition-colors"
          >
            My Orders
          </NuxtLink>
        </div>
      </div>

      <div v-else class="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_380px]">
        <form class="space-y-6" @submit.prevent="submitOrder">
          <div
            v-if="submitError"
            role="alert"
            class="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <span class="font-medium">{{ submitError }}</span>
            <NuxtLink
              to="/cart"
              class="inline-flex shrink-0 items-center justify-center rounded-lg bg-white px-3.5 py-1.5 text-xs font-bold text-red-700 border border-red-200 hover:bg-red-50"
            >
              Return to Cart
            </NuxtLink>
          </div>

          <!-- 1. Fulfillment -->
          <section class="rounded-2xl bg-white p-5 sm:p-6 shadow-card">
            <h2 class="text-base font-bold text-[#141b2b]">1. Delivery or Store Pickup</h2>
            <p class="mt-0.5 text-xs text-stone-500">
              Choose doorstep courier delivery or collect from the seller counter.
            </p>

            <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                @click="switchFulfillment('courier')"
                class="flex flex-col items-start rounded-xl border p-4 text-left transition-all"
                :class="selectedFulfillment === 'courier'
                  ? 'border-brand-600 bg-brand-50/40 ring-1 ring-brand-600'
                  : 'border-warm-200 bg-white hover:bg-warm-50'"
              >
                <span class="text-sm font-bold text-[#141b2b]">Courier Delivery</span>
                <span class="mt-1 text-xs text-stone-500">Delivered straight to your doorstep</span>
              </button>

              <button
                type="button"
                @click="switchFulfillment('pickup')"
                class="flex flex-col items-start rounded-xl border p-4 text-left transition-all"
                :class="selectedFulfillment === 'pickup'
                  ? 'border-brand-600 bg-brand-50/40 ring-1 ring-brand-600'
                  : 'border-warm-200 bg-white hover:bg-warm-50'"
              >
                <span class="text-sm font-bold text-[#141b2b]">Store Counter Pickup</span>
                <span class="mt-1 text-xs text-stone-500">Zero shipping fee • Collect in store</span>
              </button>
            </div>

            <div v-if="selectedFulfillment === 'courier'" class="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label for="checkout-fullname" class="block text-xs font-semibold text-stone-700">
                  Recipient Full Name *
                </label>
                <input
                  id="checkout-fullname"
                  v-model="deliveryForm.fullName"
                  type="text"
                  autocomplete="name"
                  placeholder="Alex Rivera"
                  class="mt-1.5 h-11 w-full rounded-xl border border-warm-200 bg-[#F5F5F7] px-3.5 text-sm text-[#141b2b] focus:border-brand-600 focus:bg-white focus:outline-none"
                >
                <p v-if="fieldErrors.fullName" class="mt-1 text-xs font-medium text-red-600">
                  {{ fieldErrors.fullName }}
                </p>
              </div>

              <div>
                <label for="checkout-phone" class="block text-xs font-semibold text-stone-700">
                  Contact Phone *
                </label>
                <input
                  id="checkout-phone"
                  v-model="deliveryForm.phone"
                  type="tel"
                  autocomplete="tel"
                  placeholder="+1 555-0192"
                  class="mt-1.5 h-11 w-full rounded-xl border border-warm-200 bg-[#F5F5F7] px-3.5 text-sm text-[#141b2b] focus:border-brand-600 focus:bg-white focus:outline-none"
                >
                <p v-if="fieldErrors.phone" class="mt-1 text-xs font-medium text-red-600">
                  {{ fieldErrors.phone }}
                </p>
              </div>

              <div class="sm:col-span-2">
                <label for="checkout-line1" class="block text-xs font-semibold text-stone-700">
                  Street Address *
                </label>
                <input
                  id="checkout-line1"
                  v-model="deliveryForm.line1"
                  type="text"
                  autocomplete="address-line1"
                  placeholder="742 Evergreen Terrace"
                  class="mt-1.5 h-11 w-full rounded-xl border border-warm-200 bg-[#F5F5F7] px-3.5 text-sm text-[#141b2b] focus:border-brand-600 focus:bg-white focus:outline-none"
                >
                <p v-if="fieldErrors.line1" class="mt-1 text-xs font-medium text-red-600">
                  {{ fieldErrors.line1 }}
                </p>
              </div>

              <div class="sm:col-span-2">
                <label for="checkout-line2" class="block text-xs font-semibold text-stone-700">
                  Apartment, Suite, or Landmark (optional)
                </label>
                <input
                  id="checkout-line2"
                  v-model="deliveryForm.line2"
                  type="text"
                  autocomplete="address-line2"
                  placeholder="Apt 4B, Ring gate bell"
                  class="mt-1.5 h-11 w-full rounded-xl border border-warm-200 bg-[#F5F5F7] px-3.5 text-sm text-[#141b2b] focus:border-brand-600 focus:bg-white focus:outline-none"
                >
              </div>

              <div>
                <label for="checkout-city" class="block text-xs font-semibold text-stone-700">
                  City *
                </label>
                <input
                  id="checkout-city"
                  v-model="deliveryForm.city"
                  type="text"
                  autocomplete="address-level2"
                  placeholder="Austin"
                  class="mt-1.5 h-11 w-full rounded-xl border border-warm-200 bg-[#F5F5F7] px-3.5 text-sm text-[#141b2b] focus:border-brand-600 focus:bg-white focus:outline-none"
                >
                <p v-if="fieldErrors.city" class="mt-1 text-xs font-medium text-red-600">
                  {{ fieldErrors.city }}
                </p>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="checkout-region" class="block text-xs font-semibold text-stone-700">
                    State / Region
                  </label>
                  <input
                    id="checkout-region"
                    v-model="deliveryForm.region"
                    type="text"
                    autocomplete="address-level1"
                    placeholder="TX"
                    class="mt-1.5 h-11 w-full rounded-xl border border-warm-200 bg-[#F5F5F7] px-3.5 text-sm text-[#141b2b] focus:border-brand-600 focus:bg-white focus:outline-none"
                  >
                </div>
                <div>
                  <label for="checkout-postal" class="block text-xs font-semibold text-stone-700">
                    Postal Code
                  </label>
                  <input
                    id="checkout-postal"
                    v-model="deliveryForm.postalCode"
                    type="text"
                    autocomplete="postal-code"
                    placeholder="78701"
                    class="mt-1.5 h-11 w-full rounded-xl border border-warm-200 bg-[#F5F5F7] px-3.5 text-sm text-[#141b2b] focus:border-brand-600 focus:bg-white focus:outline-none"
                  >
                </div>
              </div>
            </div>

            <div v-else class="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label for="pickup-name" class="block text-xs font-semibold text-stone-700">
                  Pickup Contact Name *
                </label>
                <input
                  id="pickup-name"
                  v-model="pickupForm.contactName"
                  type="text"
                  placeholder="Alex Rivera"
                  class="mt-1.5 h-11 w-full rounded-xl border border-warm-200 bg-[#F5F5F7] px-3.5 text-sm text-[#141b2b] focus:border-brand-600 focus:bg-white focus:outline-none"
                >
                <p v-if="fieldErrors.contactName" class="mt-1 text-xs font-medium text-red-600">
                  {{ fieldErrors.contactName }}
                </p>
              </div>

              <div>
                <label for="pickup-phone" class="block text-xs font-semibold text-stone-700">
                  Contact Phone *
                </label>
                <input
                  id="pickup-phone"
                  v-model="pickupForm.contactPhone"
                  type="tel"
                  placeholder="+1 555-0192"
                  class="mt-1.5 h-11 w-full rounded-xl border border-warm-200 bg-[#F5F5F7] px-3.5 text-sm text-[#141b2b] focus:border-brand-600 focus:bg-white focus:outline-none"
                >
                <p v-if="fieldErrors.contactPhone" class="mt-1 text-xs font-medium text-red-600">
                  {{ fieldErrors.contactPhone }}
                </p>
              </div>

              <div class="sm:col-span-2">
                <label class="block text-xs font-semibold text-stone-700">
                  Preferred Pickup Window
                </label>
                <div class="mt-1.5 flex flex-wrap gap-2">
                  <button
                    v-for="slot in pickupWindows"
                    :key="slot"
                    type="button"
                    @click="pickupForm.pickupWindow = slot"
                    class="rounded-xl border px-3 py-2 text-xs font-semibold transition-colors"
                    :class="pickupForm.pickupWindow === slot
                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                      : 'border-warm-200 bg-warm-50 text-stone-600 hover:bg-white'"
                  >
                    {{ slot }}
                  </button>
                </div>
              </div>
            </div>

            <div class="mt-4">
              <label for="checkout-notes" class="block text-xs font-semibold text-stone-700">
                Delivery or Packing Notes (optional)
              </label>
              <textarea
                id="checkout-notes"
                v-model="notes"
                rows="2"
                maxlength="400"
                placeholder="Gate code, safe drop-off instructions, or special requests"
                class="mt-1.5 w-full rounded-xl border border-warm-200 bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#141b2b] focus:border-brand-600 focus:bg-white focus:outline-none"
              />
            </div>
          </section>

          <!-- 2. Payment -->
          <section class="rounded-2xl bg-white p-5 sm:p-6 shadow-card">
            <h2 class="text-base font-bold text-[#141b2b]">2. Payment Method</h2>
            <p class="mt-0.5 text-xs text-stone-500">
              All amounts are verified against live shop pricing before your order is confirmed.
            </p>

            <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                v-for="option in paymentOptions"
                :key="option.value"
                type="button"
                @click="paymentMethod = option.value"
                class="flex flex-col items-start rounded-xl border p-4 text-left transition-all"
                :class="paymentMethod === option.value
                  ? 'border-brand-600 bg-brand-50/40 ring-1 ring-brand-600'
                  : 'border-warm-200 bg-white hover:bg-warm-50'"
              >
                <span class="text-sm font-bold text-[#141b2b]">{{ option.title }}</span>
                <span class="mt-1 text-xs text-stone-500">{{ option.subtitle }}</span>
              </button>
            </div>

            <div
              v-if="paymentMethod === 'card'"
              class="mt-4 rounded-xl border border-warm-200 bg-warm-50 p-4 flex items-center justify-between gap-3 text-xs"
            >
              <div>
                <p class="font-bold text-[#141b2b]">DC Store Express Card Authorization</p>
                <p class="text-stone-500 mt-0.5">
                  Instant simulated authorization for checkout — no real card charge.
                </p>
              </div>
              <span class="shrink-0 rounded-lg border border-warm-200 bg-white px-2.5 py-1 font-bold text-stone-700">
                VISA •• 4242
              </span>
            </div>
          </section>

          <div class="lg:hidden">
            <button
              type="submit"
              :disabled="submitting || !canCheckout || items.length === 0"
              class="flex h-12 w-full items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-bold text-white shadow-soft transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-warm-200 disabled:text-stone-500"
            >
              <span v-if="submitting">Placing Order…</span>
              <span v-else>Place Order • {{ formatMoney(totalCents) }}</span>
            </button>
          </div>
        </form>

        <!-- Order Summary Sidebar -->
        <aside class="rounded-2xl bg-white p-6 shadow-card lg:sticky lg:top-20">
          <div class="flex items-center justify-between">
            <h2 class="text-lg font-bold text-[#141b2b]">Order Summary</h2>
            <span class="text-xs font-semibold text-stone-500">{{ itemCount }} items</span>
          </div>

          <p
            v-if="merchantGroups.length > 1"
            class="mt-2 rounded-xl border border-warm-200 bg-warm-50 px-3 py-2 text-xs text-stone-600"
          >
            Your cart spans <span class="font-bold text-[#141b2b]">{{ merchantGroups.length }} shops</span> and will automatically create individual orders for easier tracking.
          </p>

          <div class="mt-4 max-h-72 space-y-4 overflow-y-auto pr-1">
            <div v-for="group in merchantGroups" :key="group.sellerName" class="space-y-2.5">
              <p class="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                {{ group.sellerName }}
              </p>
              <div
                v-for="item in group.lines"
                :key="item.id"
                class="flex items-center gap-3 text-sm"
              >
                <StorefrontPhoto
                  :src="item.image"
                  :alt="item.name"
                  class="h-11 w-11 shrink-0 rounded-xl border border-warm-200"
                />
                <div class="min-w-0 flex-1">
                  <p class="font-semibold text-[#141b2b] truncate text-xs">{{ item.name }}</p>
                  <p class="text-[11px] text-stone-500">
                    Qty {{ item.quantity }} × {{ formatMoney(item.priceCents) }}
                  </p>
                </div>
                <span class="text-xs font-bold text-[#141b2b] shrink-0">
                  {{ formatMoney(item.priceCents * item.quantity) }}
                </span>
              </div>
            </div>
          </div>

          <dl class="mt-5 space-y-2.5 border-t border-warm-200 pt-4 text-sm">
            <div class="flex justify-between gap-4">
              <dt class="text-stone-500">Subtotal</dt>
              <dd class="font-semibold">{{ formatMoney(subtotalCents) }}</dd>
            </div>
            <div class="flex justify-between gap-4">
              <dt class="text-stone-500">
                {{ selectedFulfillment === 'pickup' ? 'Store pickup' : 'Shipping' }}
              </dt>
              <dd class="font-semibold" :class="{ 'text-emerald-600': shippingCents === 0 }">
                {{ shippingCents === 0 ? 'Free' : formatMoney(shippingCents) }}
              </dd>
            </div>
            <div class="flex justify-between gap-4">
              <dt class="text-stone-500">Packaging</dt>
              <dd class="font-semibold">{{ formatMoney(packagingCents) }}</dd>
            </div>
            <div class="flex justify-between gap-4">
              <dt class="text-stone-500">
                Estimated tax<template v-if="taxRatePercent !== null"> ({{ taxRatePercent }}%)</template>
              </dt>
              <dd class="font-semibold">{{ formatMoney(taxCents) }}</dd>
            </div>
            <div v-if="discountCents > 0" class="flex justify-between gap-4">
              <dt class="text-stone-500">
                Coupon <span v-if="appliedCoupon" class="font-semibold text-emerald-700">({{ appliedCoupon }})</span>
              </dt>
              <dd class="font-semibold text-emerald-600">−{{ formatMoney(discountCents) }}</dd>
            </div>
          </dl>

          <div class="mt-5 flex items-baseline justify-between border-t border-warm-200 pt-4">
            <span class="text-sm font-bold">Total</span>
            <span class="text-2xl font-bold text-[#141b2b]">{{ formatMoney(totalCents) }}</span>
          </div>

          <button
            type="button"
            data-testid="place-order-button"
            :disabled="submitting || !canCheckout || items.length === 0"
            @click="submitOrder"
            class="mt-5 hidden lg:flex h-12 w-full items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-bold text-white shadow-soft transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-warm-200 disabled:text-stone-500"
          >
            <span v-if="submitting">Placing Order…</span>
            <span v-else>Place Order • {{ formatMoney(totalCents) }}</span>
          </button>

          <NuxtLink
            to="/cart"
            class="mt-3 block text-center text-xs font-semibold text-stone-500 hover:text-brand-600 transition-colors"
          >
            Edit items or coupon in cart
          </NuxtLink>
        </aside>
      </div>
    </template>
  </div>
</template>
