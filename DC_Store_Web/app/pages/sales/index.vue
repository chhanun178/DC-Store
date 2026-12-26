<template>
  <div class="space-y-6">
    <!-- Storefront Identity, Period Selector & Section Subheading -->
    <SalesHeader v-reveal />

    <div
      v-if="error"
      class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 flex items-center justify-between gap-3"
    >
      <span>{{ error }}</span>
      <button
        type="button"
        class="px-3 py-1 rounded-lg bg-white border border-rose-200 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
        @click="loadSales(true)"
      >
        Retry
      </button>
    </div>

    <!-- 4 Key Revenue & Settlement Cards -->
    <SalesStatCards v-reveal.group />

    <!-- Middle Grid: Weekly Revenue Distribution (2 cols) + Top Grossing Offerings (1 col) -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
      <div class="lg:col-span-2">
        <SalesRevenueChart v-reveal />
      </div>
      <div>
        <SalesTopOfferings v-reveal />
      </div>
    </div>

    <!-- Recent Settlement Logs Table with Search, Filter & Pagination -->
    <SalesSettlementTable v-reveal />

    <!-- Next Scheduled Payout Footer Card -->
    <SalesPayoutBanner v-reveal />
  </div>
</template>

<script setup lang="ts">
definePageMeta({ middleware: ['vendor-only'] })
import { computed } from 'vue'
import { useAuth } from '~/composables/auth/useAuth'
import { useSales } from '~/composables/useSales'
import SalesHeader from '~/components/sales/SalesHeader.vue'
import SalesStatCards from '~/components/sales/SalesStatCards.vue'
import SalesRevenueChart from '~/components/sales/SalesRevenueChart.vue'
import SalesTopOfferings from '~/components/sales/SalesTopOfferings.vue'
import SalesSettlementTable from '~/components/sales/SalesSettlementTable.vue'
import SalesPayoutBanner from '~/components/sales/SalesPayoutBanner.vue'

const { displayName } = useAuth()
const { error, loadSales } = useSales()

const pageTitle = computed(
  () => `Sales & Transactions • ${displayName.value || 'Merchant Portal'} | DC Store`,
)

useHead({
  title: pageTitle,
  meta: [
    {
      name: 'description',
      content: 'Review gross merchant volume, platform fees, net payouts, and top-selling products.',
    },
  ],
})
</script>
