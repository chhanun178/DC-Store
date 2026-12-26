<script setup lang="ts">
import { formatMoney } from '~/composables/cart/useCart'
import type { PayoutBalances } from '~/composables/usePayouts'

const props = withDefaults(
  defineProps<{
    balances: PayoutBalances
    accountLast4?: string
  }>(),
  {
    accountLast4: '4821',
  },
)
</script>

<template>
  <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
    <!-- Card 1: Available Balance -->
    <div class="bg-white rounded-2xl p-5 shadow-card flex flex-col justify-between">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-stone-600">Available Balance</span>
        <div class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/60 flex items-center justify-center shrink-0">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        </div>
      </div>

      <div class="mt-3">
        <div class="text-2xl font-extrabold tracking-tight text-stone-900">
          {{ formatMoney(props.balances.availableBalanceCents) }}
        </div>
        <div class="mt-3 flex items-center gap-2 text-xs">
          <span
            class="inline-flex items-center px-2 py-0.5 rounded-md font-bold border"
            :class="
              props.balances.availableBalanceCents > 0
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
                : 'bg-warm-50 text-stone-600 border-warm-200'
            "
          >
            {{ props.balances.availableBalanceCents > 0 ? 'Ready now' : 'Settled' }}
          </span>
          <span class="text-stone-600 font-medium">
            {{ props.balances.availableOrderCount }} completed order{{ props.balances.availableOrderCount === 1 ? '' : 's' }}
          </span>
        </div>
      </div>
    </div>

    <!-- Card 2: Pending Clearance -->
    <div class="bg-white rounded-2xl p-5 shadow-card flex flex-col justify-between">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-stone-600">Pending Clearance</span>
        <div class="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200/60 flex items-center justify-center shrink-0">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
      </div>

      <div class="mt-3">
        <div class="text-2xl font-extrabold tracking-tight text-stone-900">
          {{ formatMoney(props.balances.pendingClearanceCents) }}
        </div>
        <div class="mt-3 flex items-center gap-2 text-xs">
          <span class="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-bold border border-amber-200/60">
            {{ props.balances.pendingOrderCount }} order{{ props.balances.pendingOrderCount === 1 ? '' : 's' }}
          </span>
          <span class="text-stone-600 font-medium">clears on delivery</span>
        </div>
      </div>
    </div>

    <!-- Card 3: Next Auto-Transfer -->
    <div class="bg-white rounded-2xl p-5 shadow-card flex flex-col justify-between">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-stone-600">Next Auto-Transfer</span>
        <div class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 border border-sky-200/60 flex items-center justify-center shrink-0">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path stroke-linecap="round" stroke-linejoin="round" d="M16 2v4M8 2v4m-5 4h18" />
          </svg>
        </div>
      </div>

      <div class="mt-3">
        <div class="text-2xl font-extrabold tracking-tight text-stone-900">
          {{ props.balances.nextTransferDate }}
        </div>
        <div class="mt-3 flex items-center gap-2 text-xs">
          <span class="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 font-bold border border-sky-200/60">
            Est. {{ formatMoney(props.balances.availableBalanceCents) }}
          </span>
          <span class="text-stone-600 font-medium">to •••• {{ props.accountLast4 }}</span>
        </div>
      </div>
    </div>

    <!-- Card 4: Lifetime Disbursed -->
    <div class="bg-white rounded-2xl p-5 shadow-card flex flex-col justify-between">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-stone-600">Lifetime Disbursed</span>
        <div class="w-9 h-9 rounded-xl bg-brand-50 text-brand-700 border border-brand-200/60 flex items-center justify-center shrink-0">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
      </div>

      <div class="mt-3">
        <div class="text-2xl font-extrabold tracking-tight text-stone-900">
          {{ formatMoney(props.balances.lifetimeDisbursedCents) }}
        </div>
        <div class="mt-3 flex items-center gap-2 text-xs">
          <span class="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold border border-emerald-200/60">
            {{ props.balances.payoutCount }} payout{{ props.balances.payoutCount === 1 ? '' : 's' }}
          </span>
          <span class="text-stone-600 font-medium">
            Fees: {{ formatMoney(props.balances.totalPlatformFeesCents) }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
