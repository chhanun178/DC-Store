<script setup lang="ts">
import { computed } from 'vue'
import { formatMoney } from '~/composables/cart/useCart'
import { useSales } from '~/composables/useSales'

const { stats } = useSales()

const growthPositive = computed(() => stats.value.grossGrowthPercent >= 0)
const growthLabel = computed(() => {
  const pct = stats.value.grossGrowthPercent
  const sign = pct > 0 ? '+' : ''
  return `${pct >= 0 ? '↑' : '↓'} ${sign}${pct.toFixed(1)}%`
})

const aovPositive = computed(() => stats.value.aovDeltaCents >= 0)
const aovDeltaLabel = computed(() => {
  const abs = formatMoney(Math.abs(stats.value.aovDeltaCents))
  return `${stats.value.aovDeltaCents >= 0 ? '↑ +' : '↓ -'}${abs}`
})
</script>

<template>
  <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
    <!-- Card 1: Gross Sales -->
    <div class="bg-white rounded-2xl p-5 shadow-card flex flex-col justify-between">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-stone-600">Gross Sales</span>
        <div class="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200/60 flex items-center justify-center shrink-0">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <rect x="2" y="6" width="20" height="12" rx="2" />
            <circle cx="12" cy="12" r="2.5" />
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 12h.01M18 12h.01" />
          </svg>
        </div>
      </div>

      <div class="mt-3">
        <div class="text-2xl font-extrabold tracking-tight text-stone-900">
          {{ formatMoney(stats.grossSalesCents) }}
        </div>
        <div class="mt-3 flex items-center gap-2 text-xs">
          <span
            class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold border"
            :class="
              growthPositive
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
                : 'bg-rose-50 text-rose-700 border-rose-200/60'
            "
          >
            {{ growthLabel }}
          </span>
          <span class="text-stone-600 font-medium">
            {{ stats.orderCount }} order{{ stats.orderCount === 1 ? '' : 's' }} in period
          </span>
        </div>
      </div>
    </div>

    <!-- Card 2: Net Payouts & Platform Fees -->
    <div class="bg-white rounded-2xl p-5 shadow-card flex flex-col justify-between">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-stone-600">Net Payouts</span>
        <div class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/60 flex items-center justify-center shrink-0">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        </div>
      </div>

      <div class="mt-3">
        <div class="text-2xl font-extrabold tracking-tight text-stone-900">
          {{ formatMoney(stats.netPayoutsCents) }}
        </div>
        <div class="mt-3 flex items-center gap-2 text-xs">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-bold border border-amber-200/60">
            -{{ formatMoney(stats.platformFeesCents) }}
          </span>
          <span class="text-stone-600 font-medium">5.0% platform fees</span>
        </div>
      </div>
    </div>

    <!-- Card 3: Physical Goods & Services Mix -->
    <div class="bg-white rounded-2xl p-5 shadow-card flex flex-col justify-between">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-stone-600">Physical Goods</span>
        <div class="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 border border-blue-200/60 flex items-center justify-center shrink-0">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        </div>
      </div>

      <div class="mt-3">
        <div class="text-2xl font-extrabold tracking-tight text-stone-900">
          {{ formatMoney(stats.physicalGoodsCents) }}
        </div>
        <div class="mt-3.5 flex items-center gap-3 text-xs">
          <div class="flex-1 h-2 rounded-full bg-warm-100 overflow-hidden">
            <div
              class="h-full rounded-full bg-[#0077B6]"
              :style="{ width: `${stats.physicalGoodsPercent}%`, backgroundColor: '#0077B6' }"
            />
          </div>
          <span class="font-bold text-stone-700 shrink-0">{{ stats.physicalGoodsPercent }}%</span>
        </div>
      </div>
    </div>

    <!-- Card 4: Average Order Value -->
    <div class="bg-white rounded-2xl p-5 shadow-card flex flex-col justify-between">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-stone-600">Average Order Value</span>
        <div class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 border border-sky-200/60 flex items-center justify-center shrink-0">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        </div>
      </div>

      <div class="mt-3">
        <div class="text-2xl font-extrabold tracking-tight text-stone-900">
          {{ formatMoney(stats.averageOrderValueCents) }}
        </div>
        <div class="mt-3 flex items-center gap-2 text-xs">
          <span
            class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold border"
            :class="
              aovPositive
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
                : 'bg-rose-50 text-rose-700 border-rose-200/60'
            "
          >
            {{ aovDeltaLabel }}
          </span>
          <span class="text-stone-600 font-medium">vs prior window</span>
        </div>
      </div>
    </div>
  </div>
</template>
