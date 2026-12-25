import { useAuth } from '~/composables/auth/useAuth'
import type {
  CheckoutOrderStatus,
  CheckoutResponse,
  CreateCheckoutPayload,
  CustomerOrderDetail,
  CustomerOrderSummary,
  PaymentMethod,
} from '~/types/orders-api'

export const ORDER_STATUS_META: Record<
  CheckoutOrderStatus,
  { label: string, badgeClass: string, dotClass: string, description: string }
> = {
  PLACED: {
    label: 'Order Placed',
    badgeClass: 'bg-brand-50 text-brand-700 border-brand-200',
    dotClass: 'bg-brand-500',
    description: 'Received and awaiting store confirmation.',
  },
  PACKING: {
    label: 'Packing',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
    description: 'Seller is preparing and eco-packing your items.',
  },
  READY_FOR_PICKUP: {
    label: 'Ready for Pickup',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    dotClass: 'bg-sky-500',
    description: 'Waiting for you at the store pickup counter.',
  },
  SHIPPED: {
    label: 'Out for Delivery',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    dotClass: 'bg-sky-500',
    description: 'Handed to courier and on the way to your address.',
  },
  COMPLETED: {
    label: 'Completed',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
    description: 'Delivered or picked up.',
  },
  CANCELLED: {
    label: 'Cancelled',
    badgeClass: 'bg-stone-100 text-stone-600 border-stone-200',
    dotClass: 'bg-stone-400',
    description: 'Cancelled and reserved stock restored.',
  },
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  card: 'Credit / Debit Card',
  cash_on_delivery: 'Cash on Delivery',
  pay_on_pickup: 'Pay at Store Pickup',
}

export function formatOrderDate(iso: string, withTime = true): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('en-US', withTime
    ? { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { month: 'short', day: 'numeric', year: 'numeric' })
}

export function useCustomerOrders() {
  const { authorizedFetch } = useAuth()

  async function checkout(payload: CreateCheckoutPayload): Promise<CheckoutResponse> {
    return authorizedFetch<CheckoutResponse>('/api/v1/customer/checkout', {
      method: 'POST',
      body: payload,
    })
  }

  async function listOrders(status?: CheckoutOrderStatus, page = 1): Promise<{ orders: CustomerOrderSummary[], hasMore: boolean }> {
    const params = new URLSearchParams({ page: String(page) })
    if (status) params.set('status', status)
    return authorizedFetch<{ orders: CustomerOrderSummary[], hasMore: boolean }>(
      `/api/v1/customer/orders?${params.toString()}`,
    )
  }

  async function getOrder(id: string): Promise<CustomerOrderDetail> {
    const res = await authorizedFetch<CustomerOrderDetail & { order?: CustomerOrderDetail }>(
      `/api/v1/customer/orders/${encodeURIComponent(id)}`,
    )
    return res.order ?? res
  }

  async function cancelOrder(id: string, reason?: string): Promise<CustomerOrderDetail> {
    const res = await authorizedFetch<{ order: CustomerOrderDetail }>(
      `/api/v1/customer/orders/${encodeURIComponent(id)}/cancel`,
      {
        method: 'POST',
        body: reason ? { reason } : {},
      },
    )
    return res.order
  }

  return {
    checkout,
    listOrders,
    getOrder,
    cancelOrder,
  }
}
