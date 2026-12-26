import { computed } from 'vue'
import { useAuth } from '~/composables/auth/useAuth'
import { useMessagesSocket } from '~/composables/chat/useMessagesSocket'
import { useOrdersSocket } from '~/composables/orders/useOrdersSocket'
import { useProducts } from '~/composables/useProducts'
import type { Order, OrderStatus } from '~/types/orders'
import type { CustomerOrderDetail } from '~/types/orders-api'
import { apiErrorMessage } from '~/utils/shoppingApi'

interface BackendVendorOrder extends CustomerOrderDetail {
  customerContact?: {
    name: string
    email: string
    phone: string
  }
  settlement?: {
    grossSalesCents: number
    platformFeeBps: number
    platformFeeCents: number
    netPayoutCents: number
    payoutId: string | null
  }
  shippingCarrier?: string | null
  trackingNumber?: string | null
  pickupCubby?: string | null
  merchantNotes?: Array<{ id: string, author: string, timestamp: string, text: string }>
}

interface VendorOrdersCounts {
  all: number
  placed?: number
  packing?: number
  needsPacking: number
  readyPickup: number
  shipped: number
  completed: number
  cancelled: number
  scheduledBookings?: number
}

interface VendorOrdersMetrics {
  awaitingDispatch: { count: number, delta: string }
  scheduledBookings: { count: number, label: string }
  storePickupsReady: { count: number, label: string }
  fulfillmentVelocity: { value: string, unit: string }
}

interface VendorOrdersApiResponse {
  orders: BackendVendorOrder[]
  counts: VendorOrdersCounts
  metrics: VendorOrdersMetrics
}

const mapBackendStatus = (status: BackendVendorOrder['status']): OrderStatus => {
  switch (status) {
    case 'PLACED':
      return 'Needs Packing'
    case 'PACKING':
      return 'Packed'
    case 'READY_FOR_PICKUP':
      return 'Ready for Pickup'
    case 'SHIPPED':
      return 'Shipped'
    case 'COMPLETED':
      return 'Completed'
    case 'CANCELLED':
      return 'Cancelled'
  }
}

const formatPaymentMethod = (method: BackendVendorOrder['paymentMethod']) => {
  if (method === 'cash_on_delivery') return 'Cash on Delivery'
  if (method === 'pay_on_pickup') return 'Pay on Pickup'
  return 'Card'
}

const formatRelativeAgo = (iso: string): string => {
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime())
  const mins = Math.floor(diffMs / 60_000)
  if (mins < 1) return 'Placed just now'
  if (mins < 60) return `Placed ${mins} min${mins === 1 ? '' : 's'} ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `Placed ${hrs} hr${hrs === 1 ? '' : 's'} ago`
  const days = Math.floor(hrs / 24)
  return `Placed ${days} day${days === 1 ? '' : 's'} ago`
}

const formatEventTime = (iso: string): string =>
  new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))

function toUiOrder(raw: BackendVendorOrder): Order {
  const uiStatus = mapBackendStatus(raw.status)
  const cancelled = raw.status === 'CANCELLED'
  const grossCents = raw.settlement?.grossSalesCents ?? Math.max(0, raw.subtotalCents - raw.discountCents)
  const feeCents = cancelled ? 0 : (raw.settlement?.platformFeeCents ?? Math.round(grossCents * 0.05))
  const netCents = cancelled ? 0 : (raw.settlement?.netPayoutCents ?? Math.max(0, grossCents - feeCents))

  const addressText = raw.deliveryAddress
    ? [
        raw.deliveryAddress.line1,
        raw.deliveryAddress.line2,
        raw.deliveryAddress.city,
        raw.deliveryAddress.region,
        raw.deliveryAddress.postalCode,
      ]
        .filter(Boolean)
        .join(', ')
    : raw.fulfillment === 'pickup'
      ? `Store Counter Pickup${raw.pickupDetails?.pickupWindow ? ` (${raw.pickupDetails.pickupWindow})` : ''}`
      : 'Standard Courier Delivery'

  const pmLabel = formatPaymentMethod(raw.paymentMethod)
  let paymentNote = raw.paymentStatus === 'PAID' ? `Paid via ${pmLabel}` : `Pending (${pmLabel})`
  if (cancelled) paymentNote = raw.cancelReason ? `Cancelled: ${raw.cancelReason}` : 'Cancelled'
  else if (raw.status === 'SHIPPED') paymentNote = `In Transit${raw.shippingCarrier ? ` (${raw.shippingCarrier})` : ''}`
  else if (raw.status === 'READY_FOR_PICKUP') paymentNote = 'Ready for Customer Pickup'
  else if (raw.status === 'COMPLETED') paymentNote = 'Completed & Settled'

  const carrier = raw.shippingCarrier ?? undefined
  const tracking = raw.trackingNumber ?? undefined
  let trackingUrl: string | undefined
  if (carrier && tracking) {
    const clean = encodeURIComponent(tracking.replace(/^#/, ''))
    if (carrier.toLowerCase().includes('ups')) trackingUrl = `https://www.ups.com/track?loc=en_US&tracknum=${clean}`
    else if (carrier.toLowerCase().includes('fedex')) trackingUrl = `https://www.fedex.com/fedextrack/?trknbr=${clean}`
    else if (carrier.toLowerCase().includes('usps')) trackingUrl = `https://tools.usps.com/go/TrackConfirmAction?tLabels=${clean}`
  }

  return {
    id: raw.id,
    displayId: `#${raw.orderNumber}`,
    status: uiStatus,
    fulfillmentType: raw.fulfillment === 'pickup' ? 'pickup' : 'delivery',
    placedAt: raw.placedAt,
    placedAgo: formatRelativeAgo(raw.placedAt),
    isNew: raw.status === 'PLACED' && Date.now() - new Date(raw.placedAt).getTime() < 3_600_000,
    customer: {
      name:
        raw.customerContact?.name ||
        raw.deliveryAddress?.fullName ||
        raw.pickupDetails?.contactName ||
        'Customer',
      email: raw.customerContact?.email || '',
      phone:
        raw.customerContact?.phone ||
        raw.deliveryAddress?.phone ||
        raw.pickupDetails?.contactPhone ||
        'Not provided',
      petName: 'Customer Order',
      petBreed: raw.fulfillment === 'pickup' ? 'Store Pickup' : 'Courier Delivery',
      petType: 'other',
      deliveryAddress: addressText,
      pickupCubby: raw.pickupCubby || (raw.fulfillment === 'pickup' ? 'Front Desk Pickup Counter' : undefined),
      notes: raw.notes || undefined,
    },
    items: raw.items.map((item) => ({
      id: item.id,
      name: item.productName,
      sku: (item.productId ?? item.id).slice(0, 8).toUpperCase(),
      quantity: item.quantity,
      unitPrice: Number((item.unitPriceCents / 100).toFixed(2)),
      image: item.imageUrl ?? undefined,
      statusTag:
        raw.status === 'PACKING' || raw.status === 'READY_FOR_PICKUP'
          ? 'Packed & verified'
          : undefined,
    })),
    pricing: {
      payoutValue: Number((netCents / 100).toFixed(2)),
      totalPaid: Number((raw.totalCents / 100).toFixed(2)),
      subtotal: Number((raw.subtotalCents / 100).toFixed(2)),
      tax: Number((raw.taxCents / 100).toFixed(2)),
      shippingFee: Number(((raw.shippingCents + raw.packagingCents) / 100).toFixed(2)),
      platformFee: Number((feeCents / 100).toFixed(2)),
      paymentMethod: pmLabel,
      paymentNote,
      paymentStatus: cancelled ? 'refunded' : raw.paymentStatus === 'PAID' ? 'paid' : 'pre-authorized',
    },
    shippingCarrier: carrier,
    trackingNumber: tracking,
    trackingUrl,
    carrierScanStatus: carrier ? `Dispatched via ${carrier}` : undefined,
    eta: raw.status === 'SHIPPED' ? 'In Transit' : undefined,
    notes: raw.merchantNotes ?? [],
    timeline: raw.events.map((ev) => ({
      title: ev.status.replace(/_/g, ' '),
      timestamp: formatEventTime(ev.createdAt),
      description: ev.note,
      completed: true,
    })),
  }
}

const emptyCounts = (): VendorOrdersCounts => ({
  all: 0,
  needsPacking: 0,
  readyPickup: 0,
  shipped: 0,
  completed: 0,
  cancelled: 0,
  scheduledBookings: 0,
})

const emptyMetrics = (): VendorOrdersMetrics => ({
  awaitingDispatch: { count: 0, delta: '0 new' },
  scheduledBookings: { count: 0, label: 'Active' },
  storePickupsReady: { count: 0, label: 'Ready' },
  fulfillmentVelocity: { value: '0.0', unit: 'hrs avg' },
})

let subscribers = 0
let inflightLoad: Promise<void> | null = null

export const useOrders = () => {
  const { showToast } = useProducts()
  const { user, isVendor, authorizedFetch } = useAuth()
  const msgSocket = useMessagesSocket()
  const ordSocket = useOrdersSocket()

  const orders = useState<Order[]>('petmall_orders_state', () => [])
  const serverCounts = useState<VendorOrdersCounts>('petmall_orders_counts', emptyCounts)
  const serverMetrics = useState<VendorOrdersMetrics>('petmall_orders_metrics', emptyMetrics)
  const loading = useState<boolean>('petmall_orders_loading', () => false)
  const error = useState<string>('petmall_orders_error', () => '')
  const loadedOwner = useState<string | null>('petmall_orders_owner', () => null)
  const mutatingId = useState<string>('petmall_orders_mutating_id', () => '')

  const activeTab = useState<string>('petmall_orders_active_tab', () => 'All')
  const searchQuery = useState<string>('petmall_orders_search_query', () => '')
  const selectedDateRange = useState<string>('petmall_orders_date_range', () => 'all')
  const selectedFulfillment = useState<string>('petmall_orders_fulfillment', () => 'all')
  const selectedSort = useState<string>('petmall_orders_sort', () => 'newest')
  const currentPage = useState<number>('petmall_orders_page', () => 1)
  const itemsPerPage = useState<number>('petmall_orders_per_page', () => 6)

  const selectedOrder = useState<Order | null>('petmall_orders_selected_order', () => null)
  const isFulfillModalOpen = useState<boolean>('petmall_orders_fulfill_modal', () => false)
  const isPickupModalOpen = useState<boolean>('petmall_orders_pickup_modal', () => false)
  const isBookingModalOpen = useState<boolean>('petmall_orders_booking_modal', () => false)
  const isTrackingModalOpen = useState<boolean>('petmall_orders_tracking_modal', () => false)
  const isPackingSlipModalOpen = useState<boolean>('petmall_orders_packingslip_modal', () => false)
  const isDetailsDrawerOpen = useState<boolean>('petmall_orders_details_drawer', () => false)
  const isContactModalOpen = useState<boolean>('petmall_orders_contact_modal', () => false)

  async function loadOrders(force = false): Promise<void> {
    if (!isVendor.value || !user.value?.id) {
      orders.value = []
      serverCounts.value = emptyCounts()
      serverMetrics.value = emptyMetrics()
      loadedOwner.value = null
      return
    }
    if (!force && inflightLoad) return inflightLoad

    const ownerId = user.value.id
    const task = (async () => {
      loading.value = true
      error.value = ''
      try {
        const res = await authorizedFetch<VendorOrdersApiResponse>('/api/v1/vendor/orders')
        if (user.value?.id !== ownerId) return
        const mapped = res.orders.map(toUiOrder)
        orders.value = mapped
        serverCounts.value = res.counts
        serverMetrics.value = res.metrics
        loadedOwner.value = ownerId

        if (selectedOrder.value) {
          const refreshed = mapped.find((o) => o.id === selectedOrder.value?.id)
          if (refreshed) selectedOrder.value = refreshed
        }
      } catch (err) {
        if (user.value?.id === ownerId) {
          error.value = apiErrorMessage(err, 'Could not load store orders.')
        }
      } finally {
        if (user.value?.id === ownerId) loading.value = false
      }
    })()

    inflightLoad = task
    try {
      await task
    } finally {
      if (inflightLoad === task) inflightLoad = null
    }
  }

  function applyUpdatedRawOrder(raw: BackendVendorOrder) {
    const updated = toUiOrder(raw)
    const idx = orders.value.findIndex((o) => o.id === updated.id)
    if (idx !== -1) {
      const copy = [...orders.value]
      copy[idx] = updated
      orders.value = copy
    } else {
      orders.value = [updated, ...orders.value]
    }
    if (selectedOrder.value?.id === updated.id) {
      selectedOrder.value = updated
    }
    void loadOrders(true)
  }

  const counts = computed(() => {
    const list = orders.value
    const needsPacking = list.filter((o) => o.status === 'Needs Packing' || o.status === 'Packed').length
    const readyPickup = list.filter((o) => o.status === 'Ready for Pickup').length
    const shipped = list.filter((o) => o.status === 'Shipped').length
    const completed = list.filter((o) => o.status === 'Completed').length
    const cancelled = list.filter((o) => o.status === 'Cancelled').length
    return {
      all: list.length,
      needsPacking,
      readyPickup,
      shipped,
      completed,
      cancelled,
      scheduledBookings: 0,
    }
  })

  const metrics = computed(() => ({
    awaitingDispatch: {
      count: counts.value.needsPacking,
      delta: serverMetrics.value.awaitingDispatch.delta,
    },
    scheduledBookings: {
      count: counts.value.scheduledBookings,
      label: 'Active',
    },
    storePickupsReady: {
      count: counts.value.readyPickup,
      label: 'Ready',
    },
    fulfillmentVelocity: serverMetrics.value.fulfillmentVelocity,
  }))

  const filteredOrders = computed(() => {
    const now = Date.now()
    return orders.value
      .filter((order) => {
        if (activeTab.value === 'Needs Packing') {
          if (order.status !== 'Needs Packing' && order.status !== 'Packed') return false
        }
        if (activeTab.value === 'Ready for Delivery / Pickup') {
          if (order.status !== 'Ready for Pickup' && order.status !== 'Packed') return false
        }
        if (activeTab.value === 'Shipped' && order.status !== 'Shipped') return false
        if (activeTab.value === 'Completed' && order.status !== 'Completed') return false
        if (activeTab.value === 'Cancelled / Refunded' && order.status !== 'Cancelled') return false

        if (selectedDateRange.value !== 'all') {
          const placedMs = new Date(order.placedAt).getTime()
          const windowMs =
            selectedDateRange.value === 'today'
              ? 86_400_000
              : selectedDateRange.value === '7days'
                ? 7 * 86_400_000
                : 30 * 86_400_000
          if (now - placedMs > windowMs) return false
        }

        if (selectedFulfillment.value !== 'all') {
          if (order.fulfillmentType !== selectedFulfillment.value) return false
        }

        const q = searchQuery.value.trim().toLowerCase().replace(/^#/, '')
        if (q) {
          const inId = order.displayId.toLowerCase().includes(q)
          const inCustomer = order.customer.name.toLowerCase().includes(q)
          const inEmail = order.customer.email.toLowerCase().includes(q)
          const inItems = order.items.some(
            (i) => i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q),
          )
          const inTracking = order.trackingNumber
            ? order.trackingNumber.toLowerCase().includes(q)
            : false
          if (!inId && !inCustomer && !inEmail && !inItems && !inTracking) {
            return false
          }
        }
        return true
      })
      .sort((a, b) => {
        if (selectedSort.value === 'oldest') {
          return new Date(a.placedAt).getTime() - new Date(b.placedAt).getTime()
        }
        if (selectedSort.value === 'highest_value') {
          return b.pricing.payoutValue - a.pricing.payoutValue
        }
        if (selectedSort.value === 'lowest_value') {
          return a.pricing.payoutValue - b.pricing.payoutValue
        }
        return new Date(b.placedAt).getTime() - new Date(a.placedAt).getTime()
      })
  })

  const totalPages = computed(() =>
    Math.max(1, Math.ceil(filteredOrders.value.length / itemsPerPage.value)),
  )

  const paginatedOrders = computed(() => {
    const safePage = Math.min(currentPage.value, totalPages.value)
    const start = (safePage - 1) * itemsPerPage.value
    return filteredOrders.value.slice(start, start + itemsPerPage.value)
  })

  const paginationInfo = computed(() => {
    const total = filteredOrders.value.length
    if (total === 0) return { start: 0, end: 0, total: 0 }
    const safePage = Math.min(currentPage.value, totalPages.value)
    const start = (safePage - 1) * itemsPerPage.value + 1
    const end = Math.min(start + itemsPerPage.value - 1, total)
    return { start, end, total }
  })

  const setActiveTab = (tab: string) => {
    activeTab.value = tab
    currentPage.value = 1
  }

  const resetFilters = () => {
    activeTab.value = 'All'
    searchQuery.value = ''
    selectedDateRange.value = 'all'
    selectedFulfillment.value = 'all'
    selectedSort.value = 'newest'
    currentPage.value = 1
    showToast('Filters have been reset.')
  }

  const openFulfillModal = (order: Order) => {
    selectedOrder.value = order
    isFulfillModalOpen.value = true
  }
  const openPickupModal = (order: Order) => {
    selectedOrder.value = order
    isPickupModalOpen.value = true
  }
  const openBookingModal = (order: Order) => {
    selectedOrder.value = order
    isBookingModalOpen.value = true
  }
  const openTrackingModal = (order: Order) => {
    selectedOrder.value = order
    isTrackingModalOpen.value = true
  }
  const openPackingSlipModal = (order?: Order) => {
    if (order) selectedOrder.value = order
    else if (!selectedOrder.value && paginatedOrders.value.length > 0) {
      selectedOrder.value = paginatedOrders.value[0] ?? null
    }
    isPackingSlipModalOpen.value = true
  }
  const openOrderDetails = (order: Order) => {
    selectedOrder.value = order
    isDetailsDrawerOpen.value = true
  }
  const openContactModal = (order: Order) => {
    selectedOrder.value = order
    isContactModalOpen.value = true
  }

  async function mutateStatus(
    orderId: string,
    body: {
      status: 'PACKING' | 'READY_FOR_PICKUP' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED'
      note?: string
      shippingCarrier?: string
      trackingNumber?: string
      pickupCubby?: string
    },
    successMessage: string,
  ) {
    mutatingId.value = orderId
    try {
      const res = await authorizedFetch<{ order: BackendVendorOrder }>(
        `/api/v1/vendor/orders/${encodeURIComponent(orderId)}/status`,
        { method: 'PATCH', body },
      )
      applyUpdatedRawOrder(res.order)
      showToast(successMessage)
      return res.order
    } catch (err) {
      showToast(apiErrorMessage(err, 'Could not update order status.'))
      return null
    } finally {
      mutatingId.value = ''
    }
  }

  const packOrder = async (orderId: string) => {
    const order = orders.value.find((o) => o.id === orderId)
    await mutateStatus(
      orderId,
      { status: 'PACKING', note: 'Items packed and verified by seller.' },
      `Order ${order?.displayId ?? ''} marked Packed! Customer notified.`,
    )
  }

  const markReadyForPickup = async (orderId: string, pickupCubby?: string) => {
    const order = orders.value.find((o) => o.id === orderId)
    const cubby = pickupCubby || 'Front Desk Pickup Cubby #01'
    await mutateStatus(
      orderId,
      { status: 'READY_FOR_PICKUP', pickupCubby: cubby },
      `Order ${order?.displayId ?? ''} is Ready for Pickup! Customer notified.`,
    )
  }

  const fulfillOrder = async (
    orderId: string,
    carrier: string,
    trackingNumber: string,
    _weightLbs: number,
  ) => {
    const order = orders.value.find((o) => o.id === orderId)
    const updated = await mutateStatus(
      orderId,
      {
        status: 'SHIPPED',
        shippingCarrier: carrier,
        trackingNumber,
        note: `Shipped via ${carrier} (Tracking: ${trackingNumber}).`,
      },
      `Order ${order?.displayId ?? ''} shipped via ${carrier}! Customer notified.`,
    )
    if (updated) isFulfillModalOpen.value = false
  }

  const markPickedUp = async (orderId: string) => {
    const order = orders.value.find((o) => o.id === orderId)
    const updated = await mutateStatus(
      orderId,
      { status: 'COMPLETED', note: 'Picked up in person at store counter.' },
      `Order ${order?.displayId ?? ''} confirmed picked up!`,
    )
    if (updated) isPickupModalOpen.value = false
  }

  const markDelivered = async (orderId: string) => {
    const order = orders.value.find((o) => o.id === orderId)
    await mutateStatus(
      orderId,
      { status: 'COMPLETED', note: 'Delivered and completed.' },
      `Order ${order?.displayId ?? ''} marked Delivered! Funds cleared for payout.`,
    )
  }

  const checkInBooking = (orderId: string) => {
    void markDelivered(orderId)
  }

  const rescheduleBooking = (_orderId: string, newTime: string) => {
    isBookingModalOpen.value = false
    showToast(`Session updated to ${newTime}.`)
  }

  const cancelOrder = async (orderId: string, reason: string) => {
    const order = orders.value.find((o) => o.id === orderId)
    const updated = await mutateStatus(
      orderId,
      { status: 'CANCELLED', note: reason || 'Cancelled by seller' },
      `Order ${order?.displayId ?? ''} cancelled and stock restored.`,
    )
    if (updated) isDetailsDrawerOpen.value = false
  }

  const addOrderNote = async (orderId: string, text: string) => {
    if (!text.trim()) return
    try {
      const res = await authorizedFetch<{ order: BackendVendorOrder }>(
        `/api/v1/vendor/orders/${encodeURIComponent(orderId)}/notes`,
        { method: 'POST', body: { text: text.trim() } },
      )
      applyUpdatedRawOrder(res.order)
      showToast('Note saved to order.')
    } catch (err) {
      showToast(apiErrorMessage(err, 'Could not save order note.'))
    }
  }

  const sendCustomerMessage = (orderId: string, _message: string, channel: 'SMS' | 'Email') => {
    const order = orders.value.find((o) => o.id === orderId)
    if (order) {
      isContactModalOpen.value = false
      showToast(
        `${channel} update logged for ${order.customer.name} (${channel === 'SMS' ? order.customer.phone : order.customer.email}).`,
      )
    }
  }

  const exportOrdersCsv = () => {
    const headers = [
      'Order ID',
      'Status',
      'Fulfillment Type',
      'Date Placed',
      'Customer Name',
      'Customer Email',
      'Customer Phone',
      'Items Count',
      'Items Summary',
      'Net Payout ($)',
      'Platform Fee ($)',
      'Total Paid ($)',
      'Payment Method',
      'Tracking Number',
      'Carrier',
    ]

    const rows = filteredOrders.value.map((order) => [
      order.displayId,
      order.status,
      order.fulfillmentType,
      order.placedAt,
      `"${order.customer.name.replace(/"/g, '""')}"`,
      order.customer.email,
      order.customer.phone,
      order.items.reduce((sum, item) => sum + item.quantity, 0),
      `"${order.items.map((i) => `${i.quantity}x ${i.name.replace(/"/g, '""')}`).join('; ')}"`,
      order.pricing.payoutValue.toFixed(2),
      order.pricing.platformFee.toFixed(2),
      order.pricing.totalPaid.toFixed(2),
      order.pricing.paymentMethod,
      order.trackingNumber || 'N/A',
      order.shippingCarrier || 'N/A',
    ])

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute(
      'download',
      `DC_Store_Orders_${new Date().toISOString().slice(0, 10)}.csv`,
    )
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    showToast(`Exported ${filteredOrders.value.length} orders to CSV.`)
  }

  if (import.meta.client) {
    let offs: Array<() => void> = []
    onMounted(() => {
      subscribers += 1
      if (loadedOwner.value !== (user.value?.id ?? null)) {
        void loadOrders(true)
      }
      if (subscribers === 1) {
        offs = [
          msgSocket.on('order:updated', () => void loadOrders(true)),
          msgSocket.on('order:notification', () => void loadOrders(true)),
          ordSocket.onUpdate(() => void loadOrders(true)),
        ]
      }
    })
    onBeforeUnmount(() => {
      subscribers = Math.max(0, subscribers - 1)
      if (subscribers === 0) {
        offs.forEach((off) => off())
        offs = []
      }
    })
    watch(
      () => user.value?.id,
      (id) => {
        if (loadedOwner.value !== (id ?? null)) {
          void loadOrders(true)
        }
      },
    )
  }

  return {
    orders,
    loading,
    error,
    mutatingId,
    activeTab,
    searchQuery,
    selectedDateRange,
    selectedFulfillment,
    selectedSort,
    currentPage,
    itemsPerPage,
    counts,
    metrics,
    filteredOrders,
    paginatedOrders,
    totalPages,
    paginationInfo,
    selectedOrder,
    isFulfillModalOpen,
    isPickupModalOpen,
    isBookingModalOpen,
    isTrackingModalOpen,
    isPackingSlipModalOpen,
    isDetailsDrawerOpen,
    isContactModalOpen,
    loadOrders,
    setActiveTab,
    resetFilters,
    openFulfillModal,
    openPickupModal,
    openBookingModal,
    openTrackingModal,
    openPackingSlipModal,
    openOrderDetails,
    openContactModal,
    packOrder,
    markReadyForPickup,
    fulfillOrder,
    markPickedUp,
    markDelivered,
    checkInBooking,
    rescheduleBooking,
    cancelOrder,
    addOrderNote,
    sendCustomerMessage,
    exportOrdersCsv,
  }
}
