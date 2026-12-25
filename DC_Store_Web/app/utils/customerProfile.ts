import type { CustomerOrderStatus } from '~/types/customer-profile'

export const PROFILE_API = '/api/v1/customer/profile'
export const CUSTOMER_ORDERS_API = '/api/v1/customer/orders'

export const orderStatuses: Record<CustomerOrderStatus, { label: string, classes: string }> = {
  pending: { label: 'Pending', classes: 'bg-warm-100 text-warm-800' },
  processing: { label: 'Processing', classes: 'bg-brand-100 text-brand-900' },
  shipped: { label: 'In transit', classes: 'bg-brand-100 text-brand-900' },
  delivered: { label: 'Delivered', classes: 'bg-emerald-100 text-emerald-800' },
  cancelled: { label: 'Cancelled', classes: 'bg-red-100 text-red-800' },
  refunded: { label: 'Refunded', classes: 'bg-stone-100 text-stone-700' },
}

export function formatProfileDate(value: string, options: Intl.DateTimeFormatOptions = {
  month: 'short', day: 'numeric', year: 'numeric',
}) {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options }).format(new Date(value))
}
