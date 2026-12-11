<script setup lang="ts">
import { formatMoney, useCart } from '~/composables/cart/useCart'

const { subtotalCents, remainingForFreeDeliveryCents, freeDeliveryProgress, freeDeliveryThresholdCents } = useCart()
const qualified = computed(() => remainingForFreeDeliveryCents.value === 0)
</script>

<template>
  <section v-if="freeDeliveryThresholdCents > 0" class="rounded-2xl border border-[#f1dcd3] bg-white p-5 shadow-card" aria-labelledby="delivery-progress-title">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div class="flex items-start gap-3">
        <span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
          </svg>
        </span>
        <div>
          <h2 id="delivery-progress-title" class="text-sm font-bold text-[#141b2b]">
            <template v-if="qualified">You've unlocked free courier delivery! 🎉</template>
            <template v-else>You're <span class="text-brand-600">{{ formatMoney(remainingForFreeDeliveryCents) }}</span> away from free courier delivery</template>
          </h2>
        </div>
      </div>
      <dl class="grid shrink-0 grid-cols-3 gap-4 text-xs sm:text-right">
        <div><dt class="text-stone-400">Current</dt><dd class="font-bold text-[#141b2b]">{{ formatMoney(subtotalCents) }}</dd></div>
        <div><dt class="text-stone-400">Minimum</dt><dd class="font-bold text-[#141b2b]">{{ formatMoney(freeDeliveryThresholdCents) }}</dd></div>
        <div><dt class="text-stone-400">Remaining</dt><dd class="font-bold" :class="qualified ? 'text-emerald-600' : 'text-brand-600'">{{ formatMoney(remainingForFreeDeliveryCents) }}</dd></div>
      </dl>
    </div>
    <div
      class="mt-4 h-2.5 overflow-hidden rounded-full bg-[#f6ebe7]"
      role="progressbar"
      :aria-valuenow="freeDeliveryProgress"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-label="Progress toward free delivery"
    >
      <div
        class="h-full rounded-full transition-all duration-500"
        :class="qualified ? 'bg-emerald-500' : 'bg-gradient-to-r from-brand-400 to-brand-600'"
        :style="{ width: `${freeDeliveryProgress}%` }"
      />
    </div>
  </section>
</template>
