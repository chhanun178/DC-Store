export type CheckoutOrderStatus =
  | 'PLACED'
  | 'PACKING'
  | 'READY_FOR_PICKUP'
  | 'SHIPPED'
  | 'COMPLETED'
  | 'CANCELLED'

export type FulfillmentMethod = 'courier' | 'pickup'
export type PaymentMethod = 'card' | 'cash_on_delivery' | 'pay_on_pickup'
export type PaymentStatus = 'PAID' | 'PENDING'

export interface OrderDeliveryAddress {
  fullName: string
  phone: string
  line1: string
  line2?: string
  city: string
  region?: string
  postalCode?: string
}

export interface OrderPickupDetails {
  contactName: string
  contactPhone: string
  pickupWindow?: string
}

export interface OrderItemView {
  id: string
  productId: string | null
  productName: string
  productSubtitle: string
  imageUrl: string | null
  category: string
  unitPriceCents: number
  quantity: number
  lineTotalCents: number
}

export interface OrderStatusEventView {
  id: string
  status: CheckoutOrderStatus
  note: string
  actorRole: 'CUSTOMER' | 'VENDOR' | 'SYSTEM'
  createdAt: string
}

export interface CustomerOrderSummary {
  id: string
  checkoutGroupId: string
  orderNumber: string
  status: CheckoutOrderStatus
  fulfillment: FulfillmentMethod
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  currency: string
  subtotalCents: number
  discountCents: number
  shippingCents: number
  packagingCents: number
  taxCents: number
  totalCents: number
  couponCode: string | null
  seller: { name: string, slug: string }
  itemCount: number
  previewItems: Array<{
    productName: string
    imageUrl: string | null
    quantity: number
  }>
  placedAt: string
  updatedAt: string
}

export interface CustomerOrderDetail extends CustomerOrderSummary {
  notes: string
  deliveryAddress: OrderDeliveryAddress | null
  pickupDetails: OrderPickupDetails | null
  cancelReason: string | null
  canCancel: boolean
  items: OrderItemView[]
  events: OrderStatusEventView[]
}

export interface CreateCheckoutPayload {
  fulfillment: FulfillmentMethod
  paymentMethod: PaymentMethod
  deliveryAddress?: OrderDeliveryAddress
  pickupDetails?: OrderPickupDetails
  notes?: string
}

export interface CheckoutResponse {
  checkoutGroupId: string
  summary: {
    currency: string
    orderCount: number
    subtotalCents: number
    discountCents: number
    shippingCents: number
    packagingCents: number
    taxCents: number
    totalCents: number
    couponCode: string | null
  }
  orders: CustomerOrderDetail[]
}
