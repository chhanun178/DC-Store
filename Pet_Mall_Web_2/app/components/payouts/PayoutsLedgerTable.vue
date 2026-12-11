<script setup lang="ts">
import { computed, ref } from 'vue'

export interface DisbursementRow {
  reference: string
  initiatedDate: string
  destination: string
  transferAmount: string
  processingFee: string
  feeNote: string
  status: 'Settled' | 'Processing' | 'Scheduled'
  statementName: string
}

const props = defineProps<{
  rows: DisbursementRow[]
}>()

const emit = defineEmits<{
  downloadStatement: [row: DisbursementRow]
}>()

const searchQuery = ref('')
const statusFilter = ref<'all' | 'settled' | 'processing' | 'scheduled'>('all')
const currentPage = ref(1)
const pageSize = 5

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return props.rows.filter((row) => {
    const matchesStatus =
      statusFilter.value === 'all' ||
      row.status.toLowerCase() === statusFilter.value
    const matchesQuery =
      !q ||
      row.reference.toLowerCase().includes(q) ||
      row.destination.toLowerCase().includes(q) ||
      row.initiatedDate.toLowerCase().includes(q)
    return matchesStatus && matchesQuery
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredRows.value.length / pageSize)))

const paginatedRows = computed(() => {
  const safePage = Math.min(currentPage.value, totalPages.value)
  const start = (safePage - 1) * pageSize
  return filteredRows.value.slice(start, start + pageSize)
})

const startIndex = computed(() => {
  if (filteredRows.value.length === 0) return 0
  return (Math.min(currentPage.value, totalPages.value) - 1) * pageSize + 1
})

const endIndex = computed(() =>
  Math.min(Math.min(currentPage.value, totalPages.value) * pageSize, filteredRows.value.length),
)

const goToPage = (page: number) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
  }
}
</script>

<template>
  <div class="bg-white rounded-2xl border border-warm-200/90 shadow-card overflow-hidden">
    <!-- Header & Filters -->
    <div class="p-5 sm:p-6 border-b border-warm-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div>
        <h2 class="text-xl font-bold text-stone-900 leading-snug">Disbursement Ledger</h2>
        <p class="text-sm text-stone-600 mt-0.5 font-medium">
          Complete audit log of scheduled transfers, processing deductions, and downloadable settlement statements.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <!-- Search -->
        <div class="relative w-full sm:w-64">
          <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-500">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
          </div>
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search payout reference..."
            class="w-full pl-10 pr-4 py-2 rounded-xl bg-warm-50/60 border border-warm-200 text-stone-800 placeholder-stone-500 text-sm focus:outline-none focus:bg-white focus:border-brand-500 shadow-sm"
            @input="currentPage = 1"
          />
        </div>

        <!-- Status Filter -->
        <div class="relative">
          <select
            v-model="statusFilter"
            class="appearance-none pl-3.5 pr-8 py-2 rounded-xl bg-warm-50/60 border border-warm-200 text-sm font-semibold text-stone-800 hover:border-stone-400 focus:outline-none focus:bg-white focus:border-brand-500 shadow-sm cursor-pointer"
            @change="currentPage = 1"
          >
            <option value="all">All Statuses</option>
            <option value="settled">Settled</option>
            <option value="processing">Processing</option>
            <option value="scheduled">Scheduled</option>
          </select>
          <div class="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-stone-500">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>
      </div>
    </div>

    <!-- Ledger Table -->
    <div class="overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="bg-warm-50/70 border-b border-warm-200/80 text-xs font-bold uppercase tracking-wider text-stone-600">
            <th class="py-4 px-5 sm:px-6">Payout Reference</th>
            <th class="py-4 px-4">Initiated Date</th>
            <th class="py-4 px-4">Destination</th>
            <th class="py-4 px-4">Transfer Amount</th>
            <th class="py-4 px-4">Processing Fee</th>
            <th class="py-4 px-4">Status</th>
            <th class="py-4 px-6 text-right">Settlement Document</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-warm-100 text-sm">
          <tr
            v-for="row in paginatedRows"
            :key="row.reference"
            class="odd:bg-white even:bg-warm-50/50 hover:bg-[#FFFBF5] transition-colors"
          >
            <td class="py-4 px-5 sm:px-6 font-bold text-[#B45309] text-xs whitespace-nowrap">
              {{ row.reference }}
            </td>

            <td class="py-4 px-4 text-xs text-stone-600 font-medium whitespace-nowrap">
              {{ row.initiatedDate }}
            </td>

            <td class="py-4 px-4 text-xs font-semibold text-stone-800 whitespace-nowrap">
              <div class="inline-flex items-center gap-2">
                <span class="w-2 h-2 rounded-full bg-stone-400" />
                <span>{{ row.destination }}</span>
              </div>
            </td>

            <td class="py-4 px-4 font-bold text-stone-900 whitespace-nowrap">
              {{ row.transferAmount }}
            </td>

            <td class="py-4 px-4 whitespace-nowrap">
              <div class="text-xs font-semibold text-stone-700">{{ row.processingFee }}</div>
              <div class="text-[11px] text-stone-500">{{ row.feeNote }}</div>
            </td>

            <td class="py-4 px-4 whitespace-nowrap">
              <span
                class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold"
                :class="{
                  'bg-emerald-50 text-emerald-700 border border-emerald-200/80': row.status === 'Settled',
                  'bg-amber-50 text-amber-800 border border-amber-200/80': row.status === 'Processing',
                  'bg-sky-50 text-sky-700 border border-sky-200/80': row.status === 'Scheduled',
                }"
              >
                {{ row.status }}
              </span>
            </td>

            <td class="py-4 px-6 text-right whitespace-nowrap">
              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-warm-200 bg-white hover:bg-warm-50 text-xs font-semibold text-[#2563EB] transition-colors shadow-sm cursor-pointer"
                @click="emit('downloadStatement', row)"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>{{ row.statementName }}</span>
              </button>
            </td>
          </tr>

          <tr v-if="paginatedRows.length === 0">
            <td colspan="7" class="py-10 text-center text-sm text-stone-500">
              No payouts match your current search or filter.
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Pagination Footer -->
    <div class="px-5 sm:px-6 py-4 border-t border-warm-200/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-600">
      <div>
        Showing <span class="font-bold text-stone-900">{{ startIndex }} - {{ endIndex }}</span> of
        <span class="font-bold text-stone-900">{{ filteredRows.length }}</span> disbursements
      </div>

      <div class="flex items-center gap-1.5">
        <button
          type="button"
          :disabled="currentPage <= 1"
          class="px-3 py-1.5 rounded-lg border border-warm-200 text-stone-600 hover:text-stone-900 hover:bg-warm-50 font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          @click="goToPage(currentPage - 1)"
        >
          Previous
        </button>

        <button
          v-for="page in totalPages"
          :key="page"
          type="button"
          class="w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center transition-colors cursor-pointer"
          :class="
            currentPage === page
              ? 'bg-[#9A3412] text-white shadow-sm'
              : 'border border-warm-200 text-stone-700 hover:bg-warm-50'
          "
          @click="goToPage(page)"
        >
          {{ page }}
        </button>

        <button
          type="button"
          :disabled="currentPage >= totalPages"
          class="px-3 py-1.5 rounded-lg border border-warm-200 text-stone-700 hover:text-stone-950 hover:bg-warm-50 font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          @click="goToPage(currentPage + 1)"
        >
          Next
        </button>
      </div>
    </div>
  </div>
</template>
