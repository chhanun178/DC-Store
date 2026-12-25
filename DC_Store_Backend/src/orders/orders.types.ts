import type { Fulfillment } from '../cart/cart.config.js';
import type { OrderDeliveryAddress, OrderPickupDetails } from '../database/schema.js';

export const ORDER_STATUSES = [
  'PLACED',
  'PACKING',
  'READY_FOR_PICKUP',
  'SHIPPED',
  'COMPLETED',
  'CANCELLED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ['card', 'cash_on_delivery', 'pay_on_pickup'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['PAID', 'PENDING'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const VENDOR_UPDATABLE_STATUSES = [
  'PACKING',
  'READY_FOR_PICKUP',
  'SHIPPED',
  'COMPLETED',
  'CANCELLED',
] as const;
export type VendorUpdatableStatus = (typeof VENDOR_UPDATABLE_STATUSES)[number];

export const CUSTOMER_CANCELLABLE_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'PLACED',
  'PACKING',
]);

export function allowedPaymentMethodsForFulfillment(
  fulfillment: Fulfillment,
): readonly PaymentMethod[] {
  return fulfillment === 'pickup' ? ['card', 'pay_on_pickup'] : ['card', 'cash_on_delivery'];
}

export function canVendorTransition(
  current: OrderStatus,
  next: OrderStatus,
  fulfillment: Fulfillment,
): boolean {
  if (current === 'COMPLETED' || current === 'CANCELLED' || current === next) {
    return false;
  }
  if (next === 'CANCELLED') {
    return true;
  }
  if (current === 'PLACED') {
    if (next === 'PACKING') return true;
    if (fulfillment === 'pickup' && next === 'READY_FOR_PICKUP') return true;
    if (fulfillment === 'courier' && next === 'SHIPPED') return true;
    return false;
  }
  if (current === 'PACKING') {
    if (fulfillment === 'pickup') return next === 'READY_FOR_PICKUP' || next === 'COMPLETED';
    return next === 'SHIPPED' || next === 'COMPLETED';
  }
  if (current === 'READY_FOR_PICKUP' || current === 'SHIPPED') {
    return next === 'COMPLETED';
  }
  return false;
}

export interface OrderItemView {
  id: string;
  productId: string | null;
  productName: string;
  productSubtitle: string;
  imageUrl: string | null;
  category: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export interface OrderStatusEventView {
  id: string;
  status: OrderStatus;
  note: string;
  actorRole: 'CUSTOMER' | 'VENDOR' | 'SYSTEM';
  createdAt: string;
}

export interface OrderSellerView {
  name: string;
  slug: string;
}

export interface OrderPreviewItemView {
  productName: string;
  imageUrl: string | null;
  quantity: number;
}

export interface CustomerOrderSummaryView {
  id: string;
  checkoutGroupId: string;
  orderNumber: string;
  status: OrderStatus;
  fulfillment: Fulfillment;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  currency: string;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  packagingCents: number;
  taxCents: number;
  totalCents: number;
  couponCode: string | null;
  seller: OrderSellerView;
  itemCount: number;
  previewItems: OrderPreviewItemView[];
  placedAt: string;
  updatedAt: string;
}

export interface CustomerOrderDetailView extends CustomerOrderSummaryView {
  notes: string;
  deliveryAddress: OrderDeliveryAddress | null;
  pickupDetails: OrderPickupDetails | null;
  cancelReason: string | null;
  canCancel: boolean;
  items: OrderItemView[];
  events: OrderStatusEventView[];
}

export interface CheckoutResponseView {
  checkoutGroupId: string;
  summary: {
    currency: string;
    orderCount: number;
    subtotalCents: number;
    discountCents: number;
    shippingCents: number;
    packagingCents: number;
    taxCents: number;
    totalCents: number;
    couponCode: string | null;
  };
  orders: CustomerOrderDetailView[];
}
