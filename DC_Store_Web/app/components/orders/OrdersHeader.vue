<template>
  <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
    <div class="flex items-center gap-3.5">
      <div class="relative shrink-0">
        <div class="w-12 h-12 rounded-2xl bg-[#0077B6] text-white font-bold text-sm border border-warm-300 shadow-xs flex items-center justify-center">
          {{ initials }}
        </div>
        <span
          class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white ring-1 ring-emerald-500/20"
          title="Online & Ready for Dispatch"
        />
      </div>

      <div>
        <div class="flex items-center gap-2.5 flex-wrap">
          <h1 class="text-2xl font-bold text-stone-900 tracking-tight">Orders &amp; Fulfillment</h1>
          <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#CAF0F8] text-[#0077B6] border border-[#90E0EF]">
            <span class="w-1.5 h-1.5 rounded-full bg-[#0077B6] animate-pulse" />
            {{ displayName }} • Live Pipeline
          </span>
        </div>
        <p class="text-xs sm:text-sm text-stone-500 mt-0.5">
          Track fulfillment status, process shipments, and sync live updates back to customer order pages.
        </p>
      </div>
    </div>

    <div class="flex items-center gap-2.5 shrink-0">
      <button
        type="button"
        class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-warm-200 bg-white hover:bg-warm-50 text-stone-800 text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
        @click="exportOrdersCsv"
      >
        <span>Export CSV</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'
import { useOrders } from '~/composables/useOrders'

const { displayName, initials } = useAuth()
const { exportOrdersCsv } = useOrders()
</script>
