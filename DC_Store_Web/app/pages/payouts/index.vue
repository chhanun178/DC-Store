<script setup lang="ts">
definePageMeta({ middleware: ['vendor-only'] })
import { computed, ref, watch } from 'vue'
import { useAuth } from '~/composables/auth/useAuth'
import { usePayouts } from '~/composables/usePayouts'
import { useProducts } from '~/composables/useProducts'
import PayoutsHeader from '~/components/payouts/PayoutsHeader.vue'
import PayoutsStatCards from '~/components/payouts/PayoutsStatCards.vue'
import PayoutsBankingCard, { type PayoutCadence } from '~/components/payouts/PayoutsBankingCard.vue'
import PayoutsLedgerTable, { type DisbursementRow } from '~/components/payouts/PayoutsLedgerTable.vue'

const { displayName } = useAuth()
const { showToast } = useProducts()
const {
  error,
  savingSettings,
  disbursing,
  balances,
  account,
  disbursements,
  loadPayouts,
  updatePayoutSettings,
  requestDisbursement,
  exportLedgerCsv,
  downloadStatementCsv,
} = usePayouts()

const pageTitle = computed(
  () => `Payouts & Banking • ${displayName.value || 'Merchant Portal'} | DC Store`,
)

useHead({
  title: pageTitle,
  meta: [
    {
      name: 'description',
      content: 'Track merchant balances, connected bank accounts, transfer schedules, and settlement statements.',
    },
  ],
})

const editingAccount = ref(false)
const draftBankName = ref(account.value.bankName)
const draftAccountHolder = ref(account.value.accountHolder)
const draftAccountLast4 = ref(account.value.accountLast4)
const draftRoutingLast4 = ref(account.value.routingLast4)

watch(
  account,
  (next) => {
    if (!editingAccount.value) {
      draftBankName.value = next.bankName
      draftAccountHolder.value = next.accountHolder
      draftAccountLast4.value = next.accountLast4
      draftRoutingLast4.value = next.routingLast4
    }
  },
  { immediate: true, deep: true },
)

const handleToggleEditing = (open: boolean) => {
  if (open) {
    draftBankName.value = account.value.bankName
    draftAccountHolder.value = account.value.accountHolder
    draftAccountLast4.value = account.value.accountLast4
    draftRoutingLast4.value = account.value.routingLast4
  }
  editingAccount.value = open
}

const handleScheduleChange = async (schedule: PayoutCadence) => {
  if (schedule === account.value.schedule) return
  await updatePayoutSettings({ schedule })
}

const handleSaveAccount = async () => {
  if (!draftBankName.value.trim()) {
    showToast('Please enter a bank institution name.')
    return
  }
  if (!draftAccountHolder.value.trim()) {
    showToast('Please enter the account holder name.')
    return
  }
  if (!/^\d{4}$/.test(draftAccountLast4.value.trim())) {
    showToast('Please enter the 4 ending digits of your account.')
    return
  }
  if (!/^\d{4}$/.test(draftRoutingLast4.value.trim())) {
    showToast('Please enter the 4 ending digits of your routing number.')
    return
  }

  const ok = await updatePayoutSettings({
    bankName: draftBankName.value.trim(),
    accountHolder: draftAccountHolder.value.trim(),
    accountLast4: draftAccountLast4.value.trim(),
    routingLast4: draftRoutingLast4.value.trim(),
  })
  if (ok) {
    editingAccount.value = false
  }
}

const handleTransferFunds = () => {
  void requestDisbursement('standard')
}

const handleDownloadStatement = (row: DisbursementRow) => {
  downloadStatementCsv(row)
}
</script>

<template>
  <div class="space-y-6">
    <!-- Top Header -->
    <PayoutsHeader
      v-reveal
      :disbursing="disbursing"
      :can-transfer="balances.availableBalanceCents > 0"
      @export-csv="exportLedgerCsv"
      @transfer-funds="handleTransferFunds"
    />

    <div
      v-if="error"
      class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 flex items-center justify-between gap-3"
    >
      <span>{{ error }}</span>
      <button
        type="button"
        class="px-3 py-1 rounded-lg bg-white border border-rose-200 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
        @click="loadPayouts(true)"
      >
        Retry
      </button>
    </div>

    <!-- 4 Key Balance & Payout Cards -->
    <PayoutsStatCards
      v-reveal.group
      :balances="balances"
      :account-last4="account.accountLast4"
    />

    <!-- Connected Bank Account, Schedule & Processing Fee Card -->
    <PayoutsBankingCard
      v-reveal.group
      :selected-schedule="account.schedule"
      :editing-account="editingAccount"
      :saving="savingSettings"
      :bank-name="editingAccount ? draftBankName : account.bankName"
      :account-holder="editingAccount ? draftAccountHolder : account.accountHolder"
      :account-last4="editingAccount ? draftAccountLast4 : account.accountLast4"
      :routing-last4="editingAccount ? draftRoutingLast4 : account.routingLast4"
      @update:selected-schedule="handleScheduleChange"
      @update:editing-account="handleToggleEditing"
      @update:bank-name="draftBankName = $event"
      @update:account-holder="draftAccountHolder = $event"
      @update:account-last4="draftAccountLast4 = $event"
      @update:routing-last4="draftRoutingLast4 = $event"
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
