<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'

const props = withDefaults(
  defineProps<{
    disbursing?: boolean
    canTransfer?: boolean
  }>(),
  {
    disbursing: false,
    canTransfer: true,
  },
)

const emit = defineEmits<{
  exportCsv: []
  transferFunds: []
}>()

const { initials, displayName } = useAuth()
</script>

<template>
  <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
    <!-- Left: Merchant Profile & Title -->
    <div class="flex items-center gap-4">
      <div class="relative w-14 h-14 shrink-0">
        <div
          class="w-full h-full rounded-2xl bg-[#03045E] text-white font-extrabold text-lg flex items-center justify-center ring-1 ring-warm-200/90 shadow-sm"
          :title="displayName"
        >
          {{ initials }}
        </div>
        <span
          class="absolute -bottom-1 -right-1 w-5 h-5 bg-[#10B981] rounded-full flex items-center justify-center ring-2 ring-white text-white shadow-sm"
          title="Verified Banking Account"
        >
          <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </span>
      </div>

      <div>
        <div class="flex flex-wrap items-center gap-2.5">
          <h1 class="text-2xl font-bold text-stone-900 tracking-tight">Payouts &amp; Banking</h1>
          <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-xs font-semibold">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Verified Payouts
          </span>
        </div>
        <p class="text-xs sm:text-sm text-stone-600 mt-0.5 font-medium">
          Manage your connected settlement account, transfer cadence, 5.0% platform fees, and live disbursement ledger.
        </p>
      </div>
    </div>

    <!-- Right: Export CSV & Transfer Funds Actions -->
    <div class="flex flex-wrap items-center gap-2.5 shrink-0 self-start lg:self-center">
      <button
        type="button"
        class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-warm-200 bg-white hover:bg-warm-50 text-stone-800 text-sm font-semibold transition-all shadow-sm active:scale-95 cursor-pointer"
        @click="emit('exportCsv')"
      >
        <svg class="w-4 h-4 text-stone-600" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
        </svg>
        <span>Export CSV</span>
      </button>

      <button
        type="button"
        :disabled="props.disbursing || !props.canTransfer"
        class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#03045E] hover:bg-[#7C2D12] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
        @click="emit('transferFunds')"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>{{ props.disbursing ? 'Transferring...' : 'Transfer Funds' }}</span>
      </button>
    </div>
  </div>
</template>
