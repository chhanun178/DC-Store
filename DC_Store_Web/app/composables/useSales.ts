import { computed } from 'vue'
import { useAuth } from '~/composables/auth/useAuth'
import { useMessagesSocket } from '~/composables/chat/useMessagesSocket'
import { useOrdersSocket } from '~/composables/orders/useOrdersSocket'
import { useProducts } from '~/composables/useProducts'
import { formatMoney } from '~/composables/cart/useCart'
import { apiErrorMessage } from '~/utils/shoppingApi'

export type SalesPeriod = '7d' | '30d' | '90d' | 'ytd'

export interface SettlementTransaction {
  id: string
  orderId?: string
  orderNumber?: string
  placedAt?: string
  dateTime: string
  customerName: string
  customerEmail: string
  itemSummary: string
  itemType: 'product' | 'service' | 'neutral'
  paymentMethod: string
  paymentType: 'apple' | 'card' | 'klarna'
  grossCents?: number
  platformFeeCents?: number
  netPayoutCents?: number
  platformFee: string
  platformFeeRate: string
  netPayout: string
  isNegativePayout?: boolean
  status: 'Completed' | 'Settling' | 'Refunded'
}

export interface WeeklyRevenueItem {
  label: string
  totalCents?: number
  goodsCents?: number
  servicesCents?: number
  total: string
  goodsAmount: string
  servicesAmount: string
  goodsHeight: number
  servicesHeight: number
}

export interface TopOfferingItem {
  rank: number
  productId?: string
  name: string
  type?: 'product' | 'service'
  unitsSold?: number
  revenueCents?: number
  marginPercent?: number
  subtitle: string
  revenue: string
  badgeText: string
  badgeType: 'margin' | 'service'
}

export interface VendorSalesStats {
  grossSalesCents: number
  platformFeesCents: number
  netPayoutsCents: number
  physicalGoodsCents: number
  holisticServicesCents: number
  physicalGoodsPercent: number
  holisticServicesPercent: number
  averageOrderValueCents: number
  aovDeltaCents: number
  orderCount: number
  grossGrowthPercent: number
  averageProfitMarginPercent: number
}

export interface SalesPayoutSummary {
  availableBalanceCents: number
  pendingClearanceCents: number
  nextTransferDate: string
  bankName: string
  accountLast4: string
}

interface VendorSalesApiResponse {
  storeName: string
  storeSlug: string
  period: SalesPeriod
  stats: VendorSalesStats
  weeklyRevenue: WeeklyRevenueItem[]
  topOfferings: TopOfferingItem[]
  transactions: SettlementTransaction[]
  payoutSummary: SalesPayoutSummary
}

interface DisburseApiResponse {
  payout: {
    reference: string
    destination: string
    netTransferCents: number
  }
  balances: {
    availableBalanceCents: number
    pendingClearanceCents: number
    nextTransferDate: string
  }
  account: {
    bankName: string
    accountLast4: string
  }
}

const emptyStats = (): VendorSalesStats => ({
  grossSalesCents: 0,
  platformFeesCents: 0,
  netPayoutsCents: 0,
  physicalGoodsCents: 0,
  holisticServicesCents: 0,
  physicalGoodsPercent: 0,
  holisticServicesPercent: 0,
  averageOrderValueCents: 0,
  aovDeltaCents: 0,
  orderCount: 0,
  grossGrowthPercent: 0,
  averageProfitMarginPercent: 0,
})

const emptyWeeklyRevenue = (): WeeklyRevenueItem[] =>
  ['Week 1', 'Week 2', 'Week 3', 'Week 4'].map((label) => ({
    label,
    totalCents: 0,
    goodsCents: 0,
    servicesCents: 0,
    total: '$0.00 total',
    goodsAmount: '$0.00',
    servicesAmount: '$0.00',
    goodsHeight: 2,
    servicesHeight: 2,
  }))

const emptyPayoutSummary = (): SalesPayoutSummary => ({
  availableBalanceCents: 0,
  pendingClearanceCents: 0,
  nextTransferDate: 'Scheduled',
  bankName: 'ABA Bank',
  accountLast4: '4821',
})

let salesSubscribers = 0
let inflightSalesLoad: Promise<void> | null = null

export const useSales = () => {
  const { showToast } = useProducts()
  const { user, isVendor, authorizedFetch } = useAuth()
  const msgSocket = useMessagesSocket()
  const ordSocket = useOrdersSocket()

  const selectedPeriod = useState<SalesPeriod>('sales_selected_period', () => '30d')
  const searchQuery = useState<string>('sales_search_query', () => '')
  const selectedStatus = useState<string>('sales_selected_status', () => 'all')
  const currentPage = useState<number>('sales_current_page', () => 1)
  const itemsPerPage = 8

  const loading = useState<boolean>('sales_loading', () => false)
  const error = useState<string>('sales_error', () => '')
  const requestingExpress = useState<boolean>('sales_requesting_express', () => false)
  const loadedKey = useState<string | null>('sales_loaded_key', () => null)

  const storeName = useState<string>('sales_store_name', () => '')
  const storeSlug = useState<string>('sales_store_slug', () => '')
  const stats = useState<VendorSalesStats>('sales_stats', emptyStats)
  const transactions = useState<SettlementTransaction[]>('sales_settlement_transactions', () => [])
  const weeklyRevenue = useState<WeeklyRevenueItem[]>('sales_weekly_revenue', emptyWeeklyRevenue)
  const topOfferings = useState<TopOfferingItem[]>('sales_top_offerings', () => [])
  const payoutSummary = useState<SalesPayoutSummary>('sales_payout_summary', emptyPayoutSummary)

  async function loadSales(force = false): Promise<void> {
    if (!isVendor.value || !user.value?.id) {
      stats.value = emptyStats()
      transactions.value = []
      weeklyRevenue.value = emptyWeeklyRevenue()
      topOfferings.value = []
      payoutSummary.value = emptyPayoutSummary()
      loadedKey.value = null
      return
    }

    const period = selectedPeriod.value
    const key = `${user.value.id}:${period}`
    if (!force && inflightSalesLoad && loadedKey.value === key) {
      return inflightSalesLoad
    }

    const ownerId = user.value.id
    const task = (async () => {
      loading.value = true
      error.value = ''
      try {
        const res = await authorizedFetch<VendorSalesApiResponse>(
          `/api/v1/vendor/sales?period=${encodeURIComponent(period)}`,
        )
        if (user.value?.id !== ownerId || selectedPeriod.value !== period) return
        storeName.value = res.storeName
        storeSlug.value = res.storeSlug
        stats.value = res.stats
        weeklyRevenue.value = res.weeklyRevenue.length > 0 ? res.weeklyRevenue : emptyWeeklyRevenue()
        topOfferings.value = res.topOfferings
        transactions.value = res.transactions
        payoutSummary.value = res.payoutSummary
        loadedKey.value = key
      } catch (err) {
        if (user.value?.id === ownerId) {
          error.value = apiErrorMessage(err, 'Could not load sales & settlement data.')
        }
      } finally {
        if (user.value?.id === ownerId) {
          loading.value = false
        }
      }
    })()

    inflightSalesLoad = task
    try {
      await task
    } finally {
      if (inflightSalesLoad === task) inflightSalesLoad = null
    }
  }

  const filteredTransactions = computed(() => {
    return transactions.value.filter((tx) => {
      const matchesStatus =
        selectedStatus.value === 'all' ||
        tx.status.toLowerCase() === selectedStatus.value.toLowerCase()

      const query = searchQuery.value.trim().toLowerCase()
      const matchesQuery =
        !query ||
        tx.id.toLowerCase().includes(query) ||
        tx.customerName.toLowerCase().includes(query) ||
        tx.customerEmail.toLowerCase().includes(query) ||
        tx.itemSummary.toLowerCase().includes(query)

      return matchesStatus && matchesQuery
    })
  })

  const totalPages = computed(() =>
    Math.max(1, Math.ceil(filteredTransactions.value.length / itemsPerPage)),
  )

  const paginatedTransactions = computed(() => {
    const safePage = Math.min(currentPage.value, totalPages.value)
    const start = (safePage - 1) * itemsPerPage
    return filteredTransactions.value.slice(start, start + itemsPerPage)
  })

  const paginationInfo = computed(() => {
    const total = filteredTransactions.value.length
    if (total === 0) return { start: 0, end: 0, total: 0 }
    const safePage = Math.min(currentPage.value, totalPages.value)
    const start = (safePage - 1) * itemsPerPage + 1
    const end = Math.min(start + itemsPerPage - 1, total)
    return { start, end, total }
  })

  const downloadSalesReport = () => {
    if (!import.meta.client) return
    const headers = [
      'Transaction ID',
      'Date & Time',
      'Customer Name',
      'Customer Email',
      'Items Summary',
      'Payment Method',
      'Gross Sales ($)',
      'Platform Fee ($)',
      'Net Payout ($)',
      'Status',
    ]

    const rows = filteredTransactions.value.map((tx) => [
      tx.id,
      `"${tx.dateTime.replace(/"/g, '""')}"`,
      `"${tx.customerName.replace(/"/g, '""')}"`,
      tx.customerEmail,
      `"${tx.itemSummary.replace(/"/g, '""')}"`,
      `"${tx.paymentMethod.replace(/"/g, '""')}"`,
      ((tx.grossCents ?? 0) / 100).toFixed(2),
      ((tx.platformFeeCents ?? 0) / 100).toFixed(2),
      ((tx.netPayoutCents ?? 0) / 100).toFixed(2),
      tx.status,
    ])

    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `DC_Store_Sales_${selectedPeriod.value}_${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    showToast(`Exported ${filteredTransactions.value.length} settlement transaction(s) to CSV.`)
  }

  const requestExpressPayout = async () => {
    if (requestingExpress.value) return
    if (payoutSummary.value.availableBalanceCents <= 0) {
      showToast('No cleared completed-order funds are ready for express payout yet.')
      return
    }
    requestingExpress.value = true
    try {
      const res = await authorizedFetch<DisburseApiResponse>('/api/v1/vendor/payouts/disburse', {
        method: 'POST',
        body: { speed: 'express' },
      })
      payoutSummary.value = {
        availableBalanceCents: res.balances.availableBalanceCents,
        pendingClearanceCents: res.balances.pendingClearanceCents,
        nextTransferDate: res.balances.nextTransferDate,
        bankName: res.account.bankName,
        accountLast4: res.account.accountLast4,
      }
      showToast(
        `Express payout ${res.payout.reference} (${formatMoney(res.payout.netTransferCents)}) sent to ${res.payout.destination}!`,
      )
      await loadSales(true)
    } catch (err) {
      showToast(apiErrorMessage(err, 'Could not initiate express payout.'))
    } finally {
      requestingExpress.value = false
    }
  }

  const manageBanking = () => {
    void navigateTo('/payouts')
  }

  if (import.meta.client) {
    let offs: Array<() => void> = []
    onMounted(() => {
      salesSubscribers += 1
      const desiredKey = user.value?.id ? `${user.value.id}:${selectedPeriod.value}` : null
      if (loadedKey.value !== desiredKey) {
        void loadSales(true)
      }
      if (salesSubscribers === 1) {
        offs = [
          msgSocket.on('order:updated', () => void loadSales(true)),
          msgSocket.on('order:notification', () => void loadSales(true)),
          ordSocket.onUpdate(() => void loadSales(true)),
        ]
      }
    })
    onBeforeUnmount(() => {
      salesSubscribers = Math.max(0, salesSubscribers - 1)
      if (salesSubscribers === 0) {
        offs.forEach((off) => off())
        offs = []
      }
    })
    watch(
      () => [user.value?.id, selectedPeriod.value] as const,
      ([uid, period]) => {
        currentPage.value = 1
        const nextKey = uid ? `${uid}:${period}` : null
        if (loadedKey.value !== nextKey) {
          void loadSales(true)
        }
      },
    )
    watch([searchQuery, selectedStatus], () => {
      currentPage.value = 1
    })
  }

  return {
    loading,
    error,
    requestingExpress,
    storeName,
    storeSlug,
    selectedPeriod,
    searchQuery,
    selectedStatus,
    currentPage,
    totalPages,
    paginationInfo,
    stats,
    transactions,
    filteredTransactions,
    paginatedTransactions,
    weeklyRevenue,
    topOfferings,
    payoutSummary,
    loadSales,
    downloadSalesReport,
    requestExpressPayout,
    manageBanking,
  }
}
