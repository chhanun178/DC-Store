<script setup lang="ts">
import { formatMoney, useCart } from '~/composables/cart/useCart'

const {
  items, itemCount, subtotalCents, shippingCents, packagingCents, taxCents, discountCents, totalCents,
  fulfillment, appliedCoupon, couponMessage, applyCoupon, removeCoupon, taxRatePercent, loading,
} = useCart()

const code = ref('')
const feedback = ref<{ ok: boolean, message: string } | null>(null)

async function apply() {
  feedback.value = await applyCoupon(code.value)
  if (feedback.value.ok) code.value = ''
}

function clearCoupon() {
  removeCoupon()
  feedback.value = null
}

const empty = computed(() => items.value.length === 0)
const hasIssues = computed(() => items.value.some(item => Boolean(item.issue)))
const canCheckout = computed(() => !empty.value && !loading.value && !hasIssues.value)

</script>

<template>
 <aside class="rounded-2xl bg-white p-5 shadow-card sm:p-6" aria-labelledby="summary-title">
    <h2 id="summary-title" class="text-base font-bold text-[#141b2b]">Order Summary</h2>

    <dl class="mt-4 space-y-2.5 text-sm">
      <div class="flex justify-between gap-4">
        <dt class="text-stone-500">Items subtotal ({{ itemCount }})</dt>
        <dd class="font-semibold">{{ formatMoney(subtotalCents) }}</dd>
      </div>
      <div class="flex justify-between gap-4">
        <dt class="text-stone-500">{{ fulfillment === 'pickup' ? 'Store pickup' : 'Estimated shipping' }}</dt>
        <dd class="font-semibold" :class="{ 'text-emerald-600': shippingCents === 0 && !empty }">{{ shippingCents === 0 && !empty ? 'Free' : formatMoney(shippingCents) }}</dd>
      </div>
      <div class="flex justify-between gap-4">
        <dt class="text-stone-500">Packaging</dt>
        <dd class="font-semibold">{{ formatMoney(packagingCents) }}</dd>
      </div>
      <div class="flex justify-between gap-4">
        <dt class="text-stone-500">Estimated tax<template v-if="taxRatePercent !== null"> ({{ taxRatePercent }}%)</template></dt>
        <dd class="font-semibold">{{ formatMoney(taxCents) }}</dd>
      </div>
      <div class="flex justify-between gap-4">
        <dt class="text-stone-500">Coupon discount</dt>
        <dd class="font-semibold" :class="discountCents ? 'text-emerald-600' : 'text-stone-400'">−{{ formatMoney(discountCents) }}</dd>
      </div>
    </dl>

    <form class="mt-5" @submit.prevent="apply">
      <label for="coupon-code" class="text-xs font-semibold text-stone-500">Coupon code</label>
      <div class="mt-1.5 flex gap-2">
        <input
          id="coupon-code"
          v-model="code"
          type="text"
          autocomplete="off"
          placeholder="Enter code"
          class="h-10 min-w-0 flex-1 rounded-xl border border-warm-200 bg-[#F5F5F7] px-3 text-sm uppercase placeholder:normal-case focus:border-brand-400 focus:outline-none"
          :aria-describedby="feedback ? 'coupon-feedback' : undefined"
        >
        <button type="submit" class="h-10 shrink-0 rounded-xl bg-[#141b2b] px-4 text-xs font-bold text-white hover:bg-stone-800">Apply</button>
      </div>
      <p v-if="feedback" id="coupon-feedback" class="mt-1.5 text-xs" :class="feedback.ok ? 'text-emerald-600' : 'text-red-600'" role="status">{{ feedback.message }}</p>
      <p v-if="appliedCoupon" class="mt-1.5 flex items-center gap-2 text-xs">
        <span class="rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">{{ appliedCoupon }}</span>
        <button type="button" class="font-semibold text-stone-500 hover:text-red-600" @click="clearCoupon">Remove</button>
      </p>
      <p v-if="couponMessage" class="mt-1 text-xs text-amber-700" role="status">{{ couponMessage }}</p>
    </form>

    <div class="mt-5 flex items-baseline justify-between border-t border-warm-200 pt-4">
      <span class="text-sm font-bold">Total</span>
      <span class="text-2xl font-bold text-[#141b2b]">{{ formatMoney(totalCents) }}</span>
    </div>

    <div class="mt-5 space-y-2">
      <NuxtLink
        v-if="canCheckout"
        to="/checkout"
        class="flex w-full items-center justify-center rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white shadow-card transition-colors hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        Proceed to Checkout
      </NuxtLink>
      <button
        v-else
        type="button"
        disabled
        class="flex w-full cursor-not-allowed items-center justify-center rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white opacity-50 shadow-card"
      >
        Proceed to Checkout
      </button>
      <p v-if="hasIssues" class="text-center text-xs text-red-600" role="status">
        Resolve item availability issues before checking out.
      </p>
    </div>

  </aside>
</template>