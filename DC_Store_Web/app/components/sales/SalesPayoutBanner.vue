<template>
  <div class="bg-white rounded-2xl p-5 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
    <div class="flex items-start sm:items-center gap-3.5">
      <!-- Bank Building Icon -->
      <div class="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200/70 text-[#B45309] flex items-center justify-center shrink-0">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M3 10h18M4 10v8m4-8v8m4-8v8m4-8v8m4-8v8M2 18h20M12 3l9 5H3l9-5z" />
        </svg>
      </div>

      <div>
        <h3 class="text-sm font-bold text-stone-900 leading-snug">
          Next Scheduled Payout: {{ payoutSummary.nextTransferDate }}
        </h3>
        <p class="text-xs text-stone-600 mt-1 font-medium leading-relaxed">
          Cleared balance of
          <strong class="font-bold text-stone-900">
            {{ formatMoney(payoutSummary.availableBalanceCents) }}
          </strong>
          to {{ payoutSummary.bankName }} (ending in •••• {{ payoutSummary.accountLast4 }}).
          <span v-if="payoutSummary.pendingClearanceCents > 0" class="text-stone-500">
            ({{ formatMoney(payoutSummary.pendingClearanceCents) }} pending delivery clearance.)
          </span>
        </p>
      </div>
    </div>

    <!-- Action Buttons -->
    <div class="flex flex-wrap items-center gap-2.5 shrink-0 self-start md:self-center">
      <button
        type="button"
        class="px-3.5 py-2 rounded-xl bg-white border border-warm-200 hover:bg-warm-50 text-stone-800 text-sm font-semibold transition-all shadow-sm active:scale-95 cursor-pointer"
        @click="manageBanking"
      >
        Manage Banking
      </button>

      <button
        type="button"
        :disabled="requestingExpress || payoutSummary.availableBalanceCents <= 0"
        class="px-3.5 py-2 rounded-xl border border-transparent bg-[#03045E] hover:bg-[#7C2D12] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
        @click="requestExpressPayout"
      >
        {{ requestingExpress ? 'Processing...' : 'Request Express Payout' }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { formatMoney } from '~/composables/cart/useCart'
import { useSales } from '~/composables/useSales'

const { payoutSummary, requestingExpress, manageBanking, requestExpressPayout } = useSales()
</script>
