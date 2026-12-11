<script setup lang="ts">
definePageMeta({ middleware: ['vendor-only'] })
import { ref } from 'vue'
import PayoutsHeader from '~/components/payouts/PayoutsHeader.vue'
import PayoutsStatCards from '~/components/payouts/PayoutsStatCards.vue'
import PayoutsBankingCard, { type PayoutCadence } from '~/components/payouts/PayoutsBankingCard.vue'
import PayoutsLedgerTable, { type DisbursementRow } from '~/components/payouts/PayoutsLedgerTable.vue'
import { useProducts } from '~/composables/useProducts'

useHead({
  title: 'Payouts & Banking • Velvet Paws Atelier | Pet Mall',
  meta: [{ name: 'description', content: 'Track merchant balances, connected bank accounts, transfer schedules, and settlement statements.' }],
})

const { showToast } = useProducts()

const selectedSchedule = ref<PayoutCadence>('weekly')
const editingAccount = ref(false)
const bankName = ref('Silicon Valley Bank')
const accountHolder = ref('Velvet Paws Atelier LLC')
const accountLast4 = ref('6192')
const routingLast4 = ref('0210')

const disbursements = ref<DisbursementRow[]>([
  {
    reference: 'PAY-2026-1120',
    initiatedDate: 'Nov 20, 2026 • 08:00 AM',
    destination: 'Silicon Valley Bank •••• 6192',
    transferAmount: '$3,420.50',
    processingFee: '$0.00',
    feeNote: 'Standard ACH',
    status: 'Scheduled',
    statementName: 'Preview.pdf',
  },
  {
    reference: 'PAY-2026-1113',
    initiatedDate: 'Nov 13, 2026 • 08:00 AM',
    destination: 'Silicon Valley Bank •••• 6192',
    transferAmount: '$2,840.00',
    processingFee: '$0.00',
    feeNote: 'Standard ACH',
    status: 'Processing',
    statementName: 'PAY-1113.pdf',
  },
  {
    reference: 'PAY-2026-1106',
    initiatedDate: 'Nov 06, 2026 • 08:00 AM',
    destination: 'Silicon Valley Bank •••• 6192',
    transferAmount: '$3,195.80',
    processingFee: '$0.00',
    feeNote: 'Standard ACH',
    status: 'Settled',
    statementName: 'PAY-1106.pdf',
  },
  {
    reference: 'PAY-2026-1030',
    initiatedDate: 'Oct 30, 2026 • 08:00 AM',
    destination: 'Silicon Valley Bank •••• 6192',
    transferAmount: '$2,612.40',
    processingFee: '$26.12',
    feeNote: 'Express 1.0%',
    status: 'Settled',
    statementName: 'PAY-1030.pdf',
  },
  {
    reference: 'PAY-2026-1023',
    initiatedDate: 'Oct 23, 2026 • 08:00 AM',
    destination: 'Silicon Valley Bank •••• 6192',
    transferAmount: '$2,980.15',
    processingFee: '$0.00',
    feeNote: 'Standard ACH',
    status: 'Settled',
    statementName: 'PAY-1023.pdf',
  },
  {
    reference: 'PAY-2026-1016',
    initiatedDate: 'Oct 16, 2026 • 08:00 AM',
    destination: 'Silicon Valley Bank •••• 6192',
    transferAmount: '$2,455.90',
    processingFee: '$0.00',
    feeNote: 'Standard ACH',
    status: 'Settled',
    statementName: 'PAY-1016.pdf',
  },
  {
    reference: 'PAY-2026-1009',
    initiatedDate: 'Oct 09, 2026 • 08:00 AM',
    destination: 'Silicon Valley Bank •••• 6192',
    transferAmount: '$3,018.00',
    processingFee: '$0.00',
    feeNote: 'Standard ACH',
    status: 'Settled',
    statementName: 'PAY-1009.pdf',
  },
])

const handleExportCsv = () => {
  showToast('Disbursement ledger CSV exported (static UI preview).')
}

const handleTransferFunds = () => {
  showToast(`Transfer of $3,420.50 queued to ${bankName.value} (•••• ${accountLast4.value}).`)
}

const handleSaveAccount = () => {
  if (!bankName.value.trim()) {
    showToast('Please enter a bank institution name.')
    return
  }
  if (!/^\d{4}$/.test(accountLast4.value.trim())) {
    showToast('Please enter the 4 ending digits of your account.')
    return
  }
  editingAccount.value = false
  showToast(`Updated payout destination to ${bankName.value} (•••• ${accountLast4.value}).`)
}

const handleDownloadStatement = (row: DisbursementRow) => {
  showToast(`Downloading settlement document ${row.statementName}...`)
}
</script>

<template>
  <div class="space-y-6">
    <!-- Top Header -->
    <PayoutsHeader
      v-reveal
      @export-csv="handleExportCsv"
      @transfer-funds="handleTransferFunds"
    />

    <!-- 4 Key Balance & Payout Cards -->
    <PayoutsStatCards v-reveal.group :account-last4="accountLast4" />

    <!-- Connected Bank Account, Schedule & Processing Fee Card -->
    <PayoutsBankingCard
      v-reveal.group
      :selected-schedule="selectedSchedule"
      :editing-account="editingAccount"
      :bank-name="bankName"
      :account-holder="accountHolder"
      :account-last4="accountLast4"
      :routing-last4="routingLast4"
      @update:selected-schedule="selectedSchedule = $event"
      @update:editing-account="editingAccount = $event"
      @update:bank-name="bankName = $event"
      @update:account-last4="accountLast4 = $event"
      @save-account="handleSaveAccount"
    />

    <!-- Disbursement Ledger Table with Pagination -->
    <PayoutsLedgerTable
      v-reveal
      :rows="disbursements"
      @download-statement="handleDownloadStatement"
    />
  </div>
</template>
