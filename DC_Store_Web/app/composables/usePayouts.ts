import { useAuth } from '~/composables/auth/useAuth'
import { useMessagesSocket } from '~/composables/chat/useMessagesSocket'
import { useOrdersSocket } from '~/composables/orders/useOrdersSocket'
import { useProducts } from '~/composables/useProducts'
import { formatMoney } from '~/composables/cart/useCart'
import type { PayoutCadence } from '~/components/payouts/PayoutsBankingCard.vue'
import type { DisbursementRow } from '~/components/payouts/PayoutsLedgerTable.vue'
import { apiErrorMessage } from '~/utils/shoppingApi'

export interface PayoutBalances {
  availableBalanceCents: number
  availableOrderCount: number
  pendingClearanceCents: number
  pendingOrderCount: number
  lifetimeDisbursedCents: number
  payoutCount: number
  totalGrossSettledCents: number
  totalPlatformFeesCents: number
  nextTransferDate: string
}

export interface PayoutAccountSettings {
  bankName: string
  accountHolder: string
  accountLast4: string
  routingLast4: string
  schedule: PayoutCadence
  platformFeeBps: number
}

export interface PayoutDisbursementItem extends DisbursementRow {
  id: string
  initiatedAt: string
  speed: 'standard' | 'express'
  grossSalesCents: number
  platformFeesCents: number
  transferAmountCents: number
  processingFeeCents: number
  netTransferCents: number
  orderCount: number
  orderNumbers: string[]
}

interface VendorPayoutsApiResponse {
  storeName: string
  balances: PayoutBalances
  account: PayoutAccountSettings
  disbursements: PayoutDisbursementItem[]
}

interface RequestDisbursementResponse extends VendorPayoutsApiResponse {
  payout: {
    id: string
    reference: string
    destination: string
    netTransferCents: number
  }
}

const emptyBalances = (): PayoutBalances => ({
  availableBalanceCents: 0,
  availableOrderCount: 0,
  pendingClearanceCents: 0,
  pendingOrderCount: 0,
  lifetimeDisbursedCents: 0,
  payoutCount: 0,
  totalGrossSettledCents: 0,
  totalPlatformFeesCents: 0,
  nextTransferDate: 'Scheduled',
})

const defaultAccount = (): PayoutAccountSettings => ({
  bankName: 'ABA Bank',
  accountHolder: 'Merchant Settlement Account',
  accountLast4: '4821',
  routingLast4: '0110',
  schedule: 'weekly',
  platformFeeBps: 500,
})

let payoutSubscribers = 0
let inflightPayoutsLoad: Promise<void> | null = null

export const usePayouts = () => {
  const { showToast } = useProducts()
  const { user, isVendor, authorizedFetch } = useAuth()
  const msgSocket = useMessagesSocket()
  const ordSocket = useOrdersSocket()

  const loading = useState<boolean>('payouts_loading', () => false)
  const error = useState<string>('payouts_error', () => '')
  const savingSettings = useState<boolean>('payouts_saving_settings', () => false)
  const disbursing = useState<boolean>('payouts_disbursing', () => false)
  const loadedOwner = useState<string | null>('payouts_loaded_owner', () => null)

  const storeName = useState<string>('payouts_store_name', () => '')
  const balances = useState<PayoutBalances>('payouts_balances', emptyBalances)
  const account = useState<PayoutAccountSettings>('payouts_account', defaultAccount)
  const disbursements = useState<PayoutDisbursementItem[]>('payouts_disbursements', () => [])

  function applyOverview(res: VendorPayoutsApiResponse) {
    storeName.value = res.storeName
    balances.value = res.balances
    account.value = res.account
    disbursements.value = res.disbursements
  }

  async function loadPayouts(force = false): Promise<void> {
    if (!isVendor.value || !user.value?.id) {
      balances.value = emptyBalances()
      account.value = defaultAccount()
      disbursements.value = []
      loadedOwner.value = null
      return
    }
    if (!force && inflightPayoutsLoad) return inflightPayoutsLoad

    const ownerId = user.value.id
    const task = (async () => {
      loading.value = true
      error.value = ''
      try {
        const res = await authorizedFetch<VendorPayoutsApiResponse>('/api/v1/vendor/payouts')
        if (user.value?.id !== ownerId) return
        applyOverview(res)
        loadedOwner.value = ownerId
      } catch (err) {
        if (user.value?.id === ownerId) {
          error.value = apiErrorMessage(err, 'Could not load payout balances and ledger.')
        }
      } finally {
        if (user.value?.id === ownerId) {
          loading.value = false
        }
      }
    })()

    inflightPayoutsLoad = task
    try {
      await task
    } finally {
      if (inflightPayoutsLoad === task) inflightPayoutsLoad = null
    }
  }

  async function updatePayoutSettings(patch: {
    bankName?: string
    accountHolder?: string
    accountLast4?: string
    routingLast4?: string
    schedule?: PayoutCadence
  }): Promise<boolean> {
    savingSettings.value = true
    try {
      const res = await authorizedFetch<VendorPayoutsApiResponse>(
        '/api/v1/vendor/payouts/settings',
        {
          method: 'PATCH',
          body: patch,
        },
      )
      applyOverview(res)
      if (patch.schedule && Object.keys(patch).length === 1) {
        showToast(`Payout schedule updated to ${patch.schedule}.`)
      } else {
        showToast(
          `Saved payout destination ${res.account.bankName} (•••• ${res.account.accountLast4}).`,
        )
      }
      return true
    } catch (err) {
      showToast(apiErrorMessage(err, 'Could not update payout settings.'))
      return false
    } finally {
      savingSettings.value = false
    }
  }

  async function requestDisbursement(speed: 'standard' | 'express' = 'standard') {
    if (disbursing.value) return
    if (balances.value.availableBalanceCents <= 0) {
      showToast('No cleared completed-order balance is ready to transfer yet.')
      return
    }
    disbursing.value = true
    try {
      const res = await authorizedFetch<RequestDisbursementResponse>(
        '/api/v1/vendor/payouts/disburse',
        {
          method: 'POST',
          body: { speed },
        },
      )
      applyOverview(res)
      showToast(
        `Transfer ${res.payout.reference} (${formatMoney(res.payout.netTransferCents)}) initiated to ${res.payout.destination}.`,
      )
    } catch (err) {
      showToast(apiErrorMessage(err, 'Could not initiate funds transfer.'))
    } finally {
      disbursing.value = false
    }
  }

  function exportLedgerCsv() {
    if (!import.meta.client) return
    const headers = [
      'Payout Reference',
      'Initiated Date',
      'Destination',
      'Speed',
      'Order Count',
      'Orders Settled',
      'Gross Sales ($)',
      'Platform Fees ($)',
      'Processing Fee ($)',
      'Net Transfer ($)',
      'Status',
    ]
    const rows = disbursements.value.map((d) => [
      d.reference,
      `"${d.initiatedDate.replace(/"/g, '""')}"`,
      `"${d.destination.replace(/"/g, '""')}"`,
      d.speed,
      d.orderCount,
      `"${(d.orderNumbers ?? []).join('; ')}"`,
      (d.grossSalesCents / 100).toFixed(2),
      (d.platformFeesCents / 100).toFixed(2),
      (d.processingFeeCents / 100).toFixed(2),
      (d.netTransferCents / 100).toFixed(2),
      d.status,
    ])
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `DC_Store_Payouts_Ledger_${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    showToast(`Exported ${disbursements.value.length} disbursement record(s) to CSV.`)
  }

  function downloadStatementCsv(row: DisbursementRow) {
    if (!import.meta.client) return
    const full = disbursements.value.find((d) => d.reference === row.reference)
    const lines = [
      ['Settlement Statement', row.reference],
      ['Store', `"${(storeName.value || 'Merchant Store').replace(/"/g, '""')}"`],
      ['Initiated Date', `"${row.initiatedDate.replace(/"/g, '""')}"`],
      ['Destination', `"${row.destination.replace(/"/g, '""')}"`],
      ['Status', row.status],
      ['Orders Included', full ? String(full.orderCount) : 'N/A'],
      ['Order Numbers', full ? `"${full.orderNumbers.join('; ')}"` : 'N/A'],
      ['Gross Sales', full ? formatMoney(full.grossSalesCents) : 'N/A'],
      ['Platform Fees (5.0%)', full ? formatMoney(full.platformFeesCents) : 'N/A'],
      ['Processing Fee', row.processingFee],
      ['Net Disbursed Amount', row.transferAmount],
    ]
    const csv = '\uFEFF' + lines.map((l) => l.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${row.reference}_statement.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    showToast(`Downloaded settlement statement for ${row.reference}.`)
  }

  if (import.meta.client) {
    let offs: Array<() => void> = []
    onMounted(() => {
      payoutSubscribers += 1
      if (loadedOwner.value !== (user.value?.id ?? null)) {
        void loadPayouts(true)
      }
      if (payoutSubscribers === 1) {
        offs = [
          msgSocket.on('order:updated', () => void loadPayouts(true)),
          msgSocket.on('order:notification', () => void loadPayouts(true)),
          ordSocket.onUpdate(() => void loadPayouts(true)),
        ]
      }
    })
    onBeforeUnmount(() => {
      payoutSubscribers = Math.max(0, payoutSubscribers - 1)
      if (payoutSubscribers === 0) {
        offs.forEach((off) => off())
        offs = []
      }
    })
    watch(
      () => user.value?.id,
      (id) => {
        if (loadedOwner.value !== (id ?? null)) {
          void loadPayouts(true)
        }
      },
    )
  }

  return {
    loading,
    error,
    savingSettings,
    disbursing,
    storeName,
    balances,
    account,
    disbursements,
    loadPayouts,
    updatePayoutSettings,
    requestDisbursement,
    exportLedgerCsv,
    downloadStatementCsv,
  }
}
