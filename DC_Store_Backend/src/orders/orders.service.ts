import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthRepository } from '../auth/auth.repository.js';
import type { AccessTokenPayload } from '../auth/auth.types.js';
import type {
  OrderNotificationEventType,
  PayoutCadence,
} from '../database/schema.js';
import {
  MessagesRealtime,
  type OrderNotificationRealtimePayload,
} from '../messages/messages.realtime.js';
import { MessagesRepository } from '../messages/messages.repository.js';
import { MessagesService } from '../messages/messages.service.js';
import { ProductsService } from '../products/products.service.js';
import { errorBody } from '../shopping/shopping-product.js';
import type {
  AddVendorOrderNoteDto,
  CancelOrderDto,
  CreateCheckoutDto,
  NotificationsQueryDto,
  RequestPayoutDto,
  UpdateOrderStatusDto,
  UpdatePayoutSettingsDto,
} from './orders.dto.js';
import { OrdersRealtime } from './orders.realtime.js';
import { OrdersRepository, type VendorStoredOrderView } from './orders.repository.js';
import {
  allowedPaymentMethodsForFulfillment,
  type CheckoutResponseView,
  type CustomerOrderDetailView,
  type OrderStatus,
  type VendorUpdatableStatus,
} from './orders.types.js';
import {
  PLATFORM_FEE_BPS,
  SettlementsRepository,
  computeOrderSettlement,
  type OrderNotificationRecord,
} from './settlements.repository.js';

const NOTIFICATIONS_PAGE_SIZE = 25;
const formatUsd = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const formatTimestampLabel = (date: Date) =>
  new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);

const paymentMethodLabel = (method: string): string => {
  switch (method) {
    case 'card':
      return 'Card';
    case 'cash_on_delivery':
      return 'Cash on Delivery';
    case 'pay_on_pickup':
      return 'Pay on Pickup';
    default:
      return method;
  }
};

const nextScheduledTransferDate = (schedule: PayoutCadence, from = new Date()): string => {
  const target = new Date(from);
  if (schedule === 'daily') {
    target.setUTCDate(target.getUTCDate() + 1);
    while (target.getUTCDay() === 0 || target.getUTCDay() === 6) {
      target.setUTCDate(target.getUTCDate() + 1);
    }
  } else if (schedule === 'weekly') {
    const daysUntilWed = ((3 - target.getUTCDay() + 7) % 7) || 7;
    target.setUTCDate(target.getUTCDate() + daysUntilWed);
  } else {
    target.setUTCMonth(target.getUTCMonth() + 1, 1);
  }
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(target);
};

export interface VendorEnrichedOrderView extends CustomerOrderDetailView {
  customerContact: {
    name: string;
    email: string;
    phone: string;
  };
  settlement: {
    grossSalesCents: number;
    platformFeeBps: number;
    platformFeeCents: number;
    netPayoutCents: number;
    payoutId: string | null;
  };
  shippingCarrier: string | null;
  trackingNumber: string | null;
  pickupCubby: string | null;
  merchantNotes: Array<{ id: string; author: string; timestamp: string; text: string }>;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly ordersRepo: OrdersRepository,
    private readonly settlementsRepo: SettlementsRepository,
    private readonly realtime: OrdersRealtime,
    private readonly messagesRealtime: MessagesRealtime,
    private readonly messagesService: MessagesService,
    private readonly messagesRepo: MessagesRepository,
    private readonly productsService: ProductsService,
    private readonly authRepo: AuthRepository,
  ) {}

  async checkout(customerId: string, dto: CreateCheckoutDto): Promise<CheckoutResponseView> {
    const allowedMethods = allowedPaymentMethodsForFulfillment(dto.fulfillment);
    if (!allowedMethods.includes(dto.paymentMethod)) {
      throw new BadRequestException(
        errorBody(
          400,
          'Bad Request',
          'INVALID_PAYMENT_METHOD',
          dto.fulfillment === 'pickup'
            ? 'Store pickup orders accept card or pay on pickup.'
            : 'Courier delivery orders accept card or cash on delivery.',
        ),
      );
    }

    if (dto.fulfillment === 'courier' && !dto.deliveryAddress) {
      throw new BadRequestException(
        errorBody(
          400,
          'Bad Request',
          'DELIVERY_ADDRESS_REQUIRED',
          'Delivery address details are required for courier orders.',
        ),
      );
    }

    if (dto.fulfillment === 'pickup' && !dto.pickupDetails) {
      throw new BadRequestException(
        errorBody(
          400,
          'Bad Request',
          'PICKUP_DETAILS_REQUIRED',
          'Pickup contact details are required for store counter pickup orders.',
        ),
      );
    }

    const { response, createdRecords } = await this.ordersRepo.createCheckoutOrders({
      customerId,
      fulfillment: dto.fulfillment,
      paymentMethod: dto.paymentMethod,
      deliveryAddress: dto.fulfillment === 'courier' ? (dto.deliveryAddress ?? null) : null,
      pickupDetails: dto.fulfillment === 'pickup' ? (dto.pickupDetails ?? null) : null,
      notes: dto.notes ?? '',
    });

    const contacts = await this.settlementsRepo.lookupCustomerContacts([customerId]);
    const customerName =
      dto.deliveryAddress?.fullName ||
      dto.pickupDetails?.contactName ||
      contacts.get(customerId)?.name ||
      'Customer';

    for (const record of createdRecords) {
      const order = record.order;
      const paymentText =
        order.paymentStatus === 'PAID'
          ? `paid ${formatUsd(order.totalCents)} via ${paymentMethodLabel(order.paymentMethod)}`
          : `placed an order of ${formatUsd(order.totalCents)} (${paymentMethodLabel(order.paymentMethod)})`;
      const notif = await this.settlementsRepo.createOrderNotification({
        recipientId: record.vendorId,
        recipientRole: 'VENDOR',
        eventType: 'order_placed',
        orderId: order.id,
        orderNumber: order.orderNumber,
        orderStatus: order.status,
        actorName: customerName,
        title:
          order.paymentStatus === 'PAID'
            ? `New Order #${order.orderNumber} Paid (${formatUsd(order.totalCents)})`
            : `New Order #${order.orderNumber} Received (${formatUsd(order.totalCents)})`,
        preview: `${customerName} ${paymentText} for ${order.itemCount} item${order.itemCount === 1 ? '' : 's'} (${order.fulfillment === 'pickup' ? 'Store Pickup' : 'Courier Delivery'}).`,
      });
      const rtNotif = this.toRealtimeNotification(notif);

      this.realtime.orderCreated(customerId, record.vendorId, {
        orderId: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        updatedAt: order.updatedAt,
      });
      this.realtime.orderNotification(record.vendorId, rtNotif);
      this.messagesRealtime.orderNotificationCreated(record.vendorId, rtNotif);
      this.messagesRealtime.orderUpdated([customerId, record.vendorId], {
        orderId: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        updatedAt: order.updatedAt,
      });
    }

    return response;
  }

  async listCustomerOrders(
    customerId: string,
    status?: OrderStatus,
    page = 1,
  ): Promise<{ orders: unknown[]; hasMore: boolean }> {
    return this.ordersRepo.listCustomerOrders(customerId, status, page);
  }

  async getCustomerOrder(customerId: string, orderId: string): Promise<unknown> {
    const result = await this.ordersRepo.getCustomerOrderOrLegacy(customerId, orderId);
    if (!result) {
      throw new NotFoundException(
        errorBody(404, 'Not Found', 'ORDER_NOT_FOUND', 'Order not found.'),
      );
    }
    return result.kind === 'legacy'
      ? result.legacy
      : {
          ...result.order,
          items: result.order.items.map((item) => ({
            ...item,
            name: item.productName,
          })),
          order: result.order,
        };
  }

  async cancelCustomerOrder(
    customerId: string,
    orderId: string,
    dto: CancelOrderDto,
  ): Promise<{ order: CustomerOrderDetailView }> {
    const result = await this.ordersRepo.cancelCustomerOrder(customerId, orderId, dto.reason);
    if (!result) {
      throw new NotFoundException(
        errorBody(404, 'Not Found', 'ORDER_NOT_FOUND', 'Order not found.'),
      );
    }

    const contacts = await this.settlementsRepo.lookupCustomerContacts([customerId]);
    const customerName =
      result.order.deliveryAddress?.fullName ||
      result.order.pickupDetails?.contactName ||
      contacts.get(customerId)?.name ||
      'Customer';

    const notif = await this.settlementsRepo.createOrderNotification({
      recipientId: result.vendorId,
      recipientRole: 'VENDOR',
      eventType: 'order_cancelled',
      orderId: result.order.id,
      orderNumber: result.order.orderNumber,
      orderStatus: result.order.status,
      actorName: customerName,
      title: `Order #${result.order.orderNumber} Cancelled by Customer`,
      preview: `${customerName} cancelled order #${result.order.orderNumber}${result.order.cancelReason ? ` (${result.order.cancelReason})` : ''}. Inventory stock was restored.`,
    });
    const rtNotif = this.toRealtimeNotification(notif);

    this.realtime.orderStatusChanged(customerId, result.vendorId, {
      orderId: result.order.id,
      orderNumber: result.order.orderNumber,
      status: result.order.status,
      updatedAt: result.order.updatedAt,
    });
    this.realtime.orderNotification(result.vendorId, rtNotif);
    this.messagesRealtime.orderNotificationCreated(result.vendorId, rtNotif);
    this.messagesRealtime.orderUpdated([customerId, result.vendorId], {
      orderId: result.order.id,
      orderNumber: result.order.orderNumber,
      status: result.order.status,
      updatedAt: result.order.updatedAt,
    });

    return { order: result.order };
  }

  async listVendorOrders(vendorId: string, status?: OrderStatus) {
    const [allRecords, filteredRecords] = await Promise.all([
      this.ordersRepo.listVendorOrderRecords(vendorId),
      status
        ? this.ordersRepo.listVendorOrderRecords(vendorId, status)
        : Promise.resolve(null),
    ]);
    const targetRecords = filteredRecords ?? allRecords;

    const contacts = await this.settlementsRepo.lookupCustomerContacts(
      targetRecords.map((r) => r.customerId),
    );

    const counts = {
      all: allRecords.length,
      placed: allRecords.filter((r) => r.detail.status === 'PLACED').length,
      packing: allRecords.filter((r) => r.detail.status === 'PACKING').length,
      needsPacking: allRecords.filter(
        (r) => r.detail.status === 'PLACED' || r.detail.status === 'PACKING',
      ).length,
      readyPickup: allRecords.filter((r) => r.detail.status === 'READY_FOR_PICKUP').length,
      shipped: allRecords.filter((r) => r.detail.status === 'SHIPPED').length,
      completed: allRecords.filter((r) => r.detail.status === 'COMPLETED').length,
      cancelled: allRecords.filter((r) => r.detail.status === 'CANCELLED').length,
    };

    const fulfilledDurationsHrs = allRecords
      .map((r) => {
        const placedMs = new Date(r.detail.placedAt).getTime();
        const firstProgress = r.detail.events.find((ev) => ev.status !== 'PLACED');
        if (!firstProgress) return null;
        const progressMs = new Date(firstProgress.createdAt).getTime();
        return progressMs >= placedMs ? (progressMs - placedMs) / 3_600_000 : null;
      })
      .filter((v): v is number => v !== null);

    const avgVelocity =
      fulfilledDurationsHrs.length > 0
        ? (
            fulfilledDurationsHrs.reduce((sum, v) => sum + v, 0) /
            fulfilledDurationsHrs.length
          ).toFixed(1)
        : '0.0';

    const orders = targetRecords.map((rec) =>
      this.toVendorEnrichedOrder(rec, contacts.get(rec.customerId)),
    );

    return {
      orders,
      counts,
      metrics: {
        awaitingDispatch: {
          count: counts.needsPacking,
          delta: `${counts.placed} new`,
        },
        scheduledBookings: {
          count: 0,
          label: 'Active',
        },
        storePickupsReady: {
          count: counts.readyPickup,
          label: 'Ready',
        },
        fulfillmentVelocity: {
          value: avgVelocity,
          unit: 'hrs avg',
        },
      },
    };
  }

  async updateVendorOrderStatus(
    vendorId: string,
    orderId: string,
    dto: UpdateOrderStatusDto,
  ): Promise<{ order: VendorEnrichedOrderView }> {
    let effectiveNote = dto.note?.trim();
    if (!effectiveNote) {
      if (dto.status === 'SHIPPED' && (dto.shippingCarrier || dto.trackingNumber)) {
        const parts = [
          dto.shippingCarrier ? `Shipped via ${dto.shippingCarrier}` : 'Shipped by courier',
          dto.trackingNumber ? `Tracking: ${dto.trackingNumber}` : '',
        ].filter(Boolean);
        effectiveNote = parts.join(' • ');
      } else if (dto.status === 'READY_FOR_PICKUP' && dto.pickupCubby) {
        effectiveNote = `Ready for pickup at ${dto.pickupCubby}.`;
      }
    }

    const result = await this.ordersRepo.updateVendorOrderStatus(
      vendorId,
      orderId,
      dto.status,
      effectiveNote,
    );
    if (!result) {
      throw new NotFoundException(
        errorBody(404, 'Not Found', 'ORDER_NOT_FOUND', 'Order not found.'),
      );
    }

    await this.ordersRepo.setVendorFulfillmentMeta(vendorId, orderId, {
      shippingCarrier: dto.shippingCarrier,
      trackingNumber: dto.trackingNumber,
      pickupCubby: dto.pickupCubby,
    });

    const storeName = result.order.seller.name;
    const customerMessage = this.buildCustomerStatusNotification(
      result.order,
      dto.status,
      storeName,
      dto,
    );
    const notif = await this.settlementsRepo.createOrderNotification({
      recipientId: result.customerId,
      recipientRole: 'CUSTOMER',
      eventType: customerMessage.eventType,
      orderId: result.order.id,
      orderNumber: result.order.orderNumber,
      orderStatus: result.order.status,
      actorName: storeName,
      title: customerMessage.title,
      preview: customerMessage.preview,
    });
    const rtNotif = this.toRealtimeNotification(notif);

    this.realtime.orderStatusChanged(result.customerId, vendorId, {
      orderId: result.order.id,
      orderNumber: result.order.orderNumber,
      status: result.order.status,
      updatedAt: result.order.updatedAt,
    });
    this.realtime.orderNotification(result.customerId, rtNotif);
    this.messagesRealtime.orderNotificationCreated(result.customerId, rtNotif);
    this.messagesRealtime.orderUpdated([result.customerId, vendorId], {
      orderId: result.order.id,
      orderNumber: result.order.orderNumber,
      status: result.order.status,
      updatedAt: result.order.updatedAt,
    });

    const [records, contacts] = await Promise.all([
      this.ordersRepo.listVendorOrderRecords(vendorId),
      this.settlementsRepo.lookupCustomerContacts([result.customerId]),
    ]);
    const refreshed = records.find((r) => r.detail.id === orderId);
    const enriched = refreshed
      ? this.toVendorEnrichedOrder(refreshed, contacts.get(result.customerId))
      : this.toVendorEnrichedOrder(
          {
            detail: result.order,
            customerId: result.customerId,
            vendorId,
            payoutId: null,
            shippingCarrier: dto.shippingCarrier ?? null,
            trackingNumber: dto.trackingNumber ?? null,
            pickupCubby: dto.pickupCubby ?? null,
            merchantNotes: [],
          },
          contacts.get(result.customerId),
        );

    return { order: enriched };
  }

  async addVendorOrderNote(
    vendorId: string,
    orderId: string,
    dto: AddVendorOrderNoteDto,
  ): Promise<{ order: VendorEnrichedOrderView }> {
    const vendor = await this.authRepo.findUserById(vendorId);
    const author = vendor?.vendorProfile?.storeName ?? 'Merchant';
    const updated = await this.ordersRepo.appendVendorMerchantNote(vendorId, orderId, {
      id: randomUUID(),
      author,
      timestamp: formatTimestampLabel(new Date()),
      text: dto.text,
    });
    if (!updated) {
      throw new NotFoundException(
        errorBody(404, 'Not Found', 'ORDER_NOT_FOUND', 'Order not found.'),
      );
    }
    const contacts = await this.settlementsRepo.lookupCustomerContacts([updated.customerId]);
    return {
      order: this.toVendorEnrichedOrder(updated, contacts.get(updated.customerId)),
    };
  }

  async getVendorSales(
    vendorId: string,
    period: '7d' | '30d' | '90d' | 'ytd' = '30d',
  ) {
    const vendorUser = await this.authRepo.findUserById(vendorId);
    const storeName = vendorUser?.vendorProfile?.storeName ?? 'Merchant Store';
    const storeSlug = vendorUser?.vendorProfile?.storeSlug ?? '';

    const [allRecords, payoutOverview] = await Promise.all([
      this.ordersRepo.listVendorOrderRecords(vendorId),
      this.getVendorPayouts(vendorId),
    ]);

    const allProductIds = [
      ...new Set(
        allRecords.flatMap((r) =>
          r.detail.items.map((i) => i.productId).filter((id): id is string => Boolean(id)),
        ),
      ),
    ];
    const [contacts, productMeta] = await Promise.all([
      this.settlementsRepo.lookupCustomerContacts(allRecords.map((r) => r.customerId)),
      this.productsService.findProductFinancialMeta(allProductIds),
    ]);

    const now = new Date();
    const periodMs =
      period === '7d'
        ? 7 * 86_400_000
        : period === '90d'
          ? 90 * 86_400_000
          : period === 'ytd'
            ? Math.max(86_400_000, now.getTime() - Date.UTC(now.getUTCFullYear(), 0, 1))
            : 30 * 86_400_000;

    const currentStart = now.getTime() - periodMs;
    const prevStart = currentStart - periodMs;

    const periodRecords = allRecords.filter(
      (r) => new Date(r.detail.placedAt).getTime() >= currentStart,
    );
    const prevRecords = allRecords.filter((r) => {
      const t = new Date(r.detail.placedAt).getTime();
      return t >= prevStart && t < currentStart;
    });

    const activeRecords = periodRecords.filter((r) => r.detail.status !== 'CANCELLED');
    const prevActiveRecords = prevRecords.filter((r) => r.detail.status !== 'CANCELLED');

    let grossSalesCents = 0;
    let platformFeesCents = 0;
    let netPayoutsCents = 0;
    let physicalGoodsCents = 0;
    let holisticServicesCents = 0;
    let totalItemRevenueCents = 0;
    let totalItemCostCents = 0;

    const offeringsMap = new Map<
      string,
      {
        productId: string;
        name: string;
        type: 'product' | 'service';
        unitsSold: number;
        revenueCents: number;
        costCents: number;
      }
    >();

    for (const rec of activeRecords) {
      const s = computeOrderSettlement(rec.detail.subtotalCents, rec.detail.discountCents, false);
      grossSalesCents += s.grossSalesCents;
      platformFeesCents += s.platformFeeCents;
      netPayoutsCents += s.netPayoutCents;

      const rawItemSum = rec.detail.items.reduce((sum, i) => sum + i.lineTotalCents, 0);
      const factor = rawItemSum > 0 ? s.grossSalesCents / rawItemSum : 1;

      for (const item of rec.detail.items) {
        const meta = item.productId ? productMeta.get(item.productId) : undefined;
        const itemType = meta?.type ?? 'product';
        const unitCost = meta?.costCents ?? 0;
        const netLineCents = Math.round(item.lineTotalCents * factor);
        const lineCostCents = unitCost * item.quantity;

        if (itemType === 'service') holisticServicesCents += netLineCents;
        else physicalGoodsCents += netLineCents;

        totalItemRevenueCents += netLineCents;
        totalItemCostCents += lineCostCents;

        const key = item.productId ?? item.productName;
        const existing = offeringsMap.get(key) ?? {
          productId: item.productId ?? key,
          name: item.productName,
          type: itemType,
          unitsSold: 0,
          revenueCents: 0,
          costCents: 0,
        };
        existing.unitsSold += item.quantity;
        existing.revenueCents += netLineCents;
        existing.costCents += lineCostCents;
        offeringsMap.set(key, existing);
      }
    }

    const prevGrossSalesCents = prevActiveRecords.reduce(
      (sum, r) =>
        sum +
        computeOrderSettlement(r.detail.subtotalCents, r.detail.discountCents, false)
          .grossSalesCents,
      0,
    );

    const splitTotal = physicalGoodsCents + holisticServicesCents;
    const physicalGoodsPercent =
      splitTotal > 0 ? Number(((physicalGoodsCents / splitTotal) * 100).toFixed(1)) : 0;
    const holisticServicesPercent =
      splitTotal > 0 ? Number((100 - physicalGoodsPercent).toFixed(1)) : 0;

    const averageOrderValueCents =
      activeRecords.length > 0 ? Math.round(grossSalesCents / activeRecords.length) : 0;
    const prevAovCents =
      prevActiveRecords.length > 0
        ? Math.round(prevGrossSalesCents / prevActiveRecords.length)
        : 0;

    const grossGrowthPercent =
      prevGrossSalesCents > 0
        ? Number(
            (((grossSalesCents - prevGrossSalesCents) / prevGrossSalesCents) * 100).toFixed(1),
          )
        : grossSalesCents > 0
          ? 100
          : 0;

    const averageProfitMarginPercent =
      totalItemRevenueCents > 0
        ? Number(
            (
              (Math.max(0, totalItemRevenueCents - totalItemCostCents) /
                totalItemRevenueCents) *
              100
            ).toFixed(1),
          )
        : 0;

    const bucketSpan = periodMs / 4;
    const bucketLabels =
      period === '7d'
        ? ['Days 1-2', 'Days 3-4', 'Days 5-6', 'Today']
        : ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
    const rawBuckets = bucketLabels.map((label, idx) => {
      const start = currentStart + idx * bucketSpan;
      const end = idx === 3 ? now.getTime() + 1000 : currentStart + (idx + 1) * bucketSpan;
      let goodsCents = 0;
      let servicesCents = 0;
      for (const rec of activeRecords) {
        const t = new Date(rec.detail.placedAt).getTime();
        if (t < start || t >= end) continue;
        const s = computeOrderSettlement(
          rec.detail.subtotalCents,
          rec.detail.discountCents,
          false,
        );
        const rawSum = rec.detail.items.reduce((acc, i) => acc + i.lineTotalCents, 0);
        const factor = rawSum > 0 ? s.grossSalesCents / rawSum : 1;
        for (const item of rec.detail.items) {
          const meta = item.productId ? productMeta.get(item.productId) : undefined;
          const val = Math.round(item.lineTotalCents * factor);
          if (meta?.type === 'service') servicesCents += val;
          else goodsCents += val;
        }
      }
      return { label, goodsCents, servicesCents, totalCents: goodsCents + servicesCents };
    });

    const maxBarCents = Math.max(
      1,
      ...rawBuckets.flatMap((b) => [b.goodsCents, b.servicesCents]),
    );
    const weeklyRevenue = rawBuckets.map((b) => ({
      label: b.label,
      totalCents: b.totalCents,
      goodsCents: b.goodsCents,
      servicesCents: b.servicesCents,
      total: `${formatUsd(b.totalCents)} total`,
      goodsAmount: formatUsd(b.goodsCents),
      servicesAmount: formatUsd(b.servicesCents),
      goodsHeight: b.goodsCents > 0 ? Math.max(8, Math.round((b.goodsCents / maxBarCents) * 90)) : 2,
      servicesHeight:
        b.servicesCents > 0 ? Math.max(8, Math.round((b.servicesCents / maxBarCents) * 90)) : 2,
    }));

    const topOfferings = [...offeringsMap.values()]
      .sort((a, b) => b.revenueCents - a.revenueCents || b.unitsSold - a.unitsSold)
      .slice(0, 5)
      .map((entry, idx) => {
        const marginPct =
          entry.revenueCents > 0
            ? Number(
                (
                  (Math.max(0, entry.revenueCents - entry.costCents) / entry.revenueCents) *
                  100
                ).toFixed(1),
              )
            : 0;
        return {
          rank: idx + 1,
          productId: entry.productId,
          name: entry.name,
          type: entry.type,
          unitsSold: entry.unitsSold,
          revenueCents: entry.revenueCents,
          marginPercent: marginPct,
          subtitle:
            entry.type === 'service'
              ? `${entry.unitsSold} booking${entry.unitsSold === 1 ? '' : 's'}`
              : `${entry.unitsSold} unit${entry.unitsSold === 1 ? '' : 's'} sold`,
          revenue: formatUsd(entry.revenueCents),
          badgeText: entry.type === 'service' ? 'Service' : `${marginPct}% margin`,
          badgeType: (entry.type === 'service' ? 'service' : 'margin') as 'service' | 'margin',
        };
      });

    const transactions = periodRecords.map((rec) => {
      const o = rec.detail;
      const cancelled = o.status === 'CANCELLED';
      const settled = o.status === 'COMPLETED';
      const settlement = computeOrderSettlement(o.subtotalCents, o.discountCents, cancelled);
      const contact = contacts.get(rec.customerId);
      const customerName =
        o.deliveryAddress?.fullName ||
        o.pickupDetails?.contactName ||
        contact?.name ||
        'Customer';
      const customerEmail = contact?.email ?? '';
      const firstItem = o.items[0];
      const extraCount = Math.max(0, o.items.length - 1);
      const itemSummary = firstItem
        ? `${firstItem.quantity}x ${firstItem.productName}${extraCount > 0 ? ` +${extraCount} more` : ''}`
        : `Order #${o.orderNumber}`;
      const status: 'Completed' | 'Settling' | 'Refunded' = cancelled
        ? 'Refunded'
        : settled
          ? 'Completed'
          : 'Settling';

      return {
        id: `#${o.orderNumber}`,
        orderId: o.id,
        orderNumber: o.orderNumber,
        placedAt: o.placedAt,
        dateTime: formatTimestampLabel(new Date(o.placedAt)),
        customerName,
        customerEmail,
        itemSummary,
        itemType: (cancelled ? 'neutral' : 'product') as 'product' | 'service' | 'neutral',
        paymentMethod: paymentMethodLabel(o.paymentMethod),
        paymentType: 'card' as const,
        grossCents: settlement.grossSalesCents,
        platformFeeCents: settlement.platformFeeCents,
        netPayoutCents: settlement.netPayoutCents,
        platformFee: cancelled ? '$0.00' : `-${formatUsd(settlement.platformFeeCents)}`,
        platformFeeRate: cancelled ? '' : `(${(PLATFORM_FEE_BPS / 100).toFixed(1)}%)`,
        netPayout: cancelled ? '$0.00' : formatUsd(settlement.netPayoutCents),
        isNegativePayout: false,
        status,
      };
    });

    return {
      storeName,
      storeSlug,
      period,
      stats: {
        grossSalesCents,
        platformFeesCents,
        netPayoutsCents,
        physicalGoodsCents,
        holisticServicesCents,
        physicalGoodsPercent,
        holisticServicesPercent,
        averageOrderValueCents,
        aovDeltaCents: averageOrderValueCents - prevAovCents,
        orderCount: activeRecords.length,
        grossGrowthPercent,
        averageProfitMarginPercent,
      },
      weeklyRevenue,
      topOfferings,
      transactions,
      payoutSummary: {
        availableBalanceCents: payoutOverview.balances.availableBalanceCents,
        pendingClearanceCents: payoutOverview.balances.pendingClearanceCents,
        nextTransferDate: payoutOverview.balances.nextTransferDate,
        bankName: payoutOverview.account.bankName,
        accountLast4: payoutOverview.account.accountLast4,
      },
    };
  }

  async getVendorPayouts(vendorId: string) {
    const vendorUser = await this.authRepo.findUserById(vendorId);
    const storeName = vendorUser?.vendorProfile?.storeName ?? 'Merchant Store';

    const [account, allRecords, payouts] = await Promise.all([
      this.settlementsRepo.getOrCreatePayoutAccount(vendorId, storeName),
      this.ordersRepo.listVendorOrderRecords(vendorId),
      this.settlementsRepo.listVendorPayouts(vendorId),
    ]);

    const clearedUnpaid = allRecords.filter(
      (r) =>
        r.detail.status === 'COMPLETED' &&
        r.payoutId === null &&
        computeOrderSettlement(r.detail.subtotalCents, r.detail.discountCents, false)
          .netPayoutCents > 0,
    );
    const pendingOrders = allRecords.filter(
      (r) =>
        r.detail.status !== 'COMPLETED' &&
        r.detail.status !== 'CANCELLED' &&
        r.payoutId === null &&
        computeOrderSettlement(r.detail.subtotalCents, r.detail.discountCents, false)
          .netPayoutCents > 0,
    );

    const availableBalanceCents = clearedUnpaid.reduce(
      (sum, r) =>
        sum +
        computeOrderSettlement(r.detail.subtotalCents, r.detail.discountCents, false)
          .netPayoutCents,
      0,
    );
    const pendingClearanceCents = pendingOrders.reduce(
      (sum, r) =>
        sum +
        computeOrderSettlement(r.detail.subtotalCents, r.detail.discountCents, false)
          .netPayoutCents,
      0,
    );
    const lifetimeDisbursedCents = payouts.reduce((sum, p) => sum + p.netTransferCents, 0);
    const totalGrossSettledCents = allRecords
      .filter((r) => r.detail.status !== 'CANCELLED')
      .reduce(
        (sum, r) =>
          sum +
          computeOrderSettlement(r.detail.subtotalCents, r.detail.discountCents, false)
            .grossSalesCents,
        0,
      );
    const totalPlatformFeesCents = allRecords
      .filter((r) => r.detail.status !== 'CANCELLED')
      .reduce(
        (sum, r) =>
          sum +
          computeOrderSettlement(r.detail.subtotalCents, r.detail.discountCents, false)
            .platformFeeCents,
        0,
      );

    const disbursements = payouts.map((p) => ({
      id: p.id,
      reference: p.reference,
      initiatedAt: p.initiatedAt.toISOString(),
      initiatedDate: formatTimestampLabel(p.initiatedAt),
      destination: p.destination,
      speed: p.speed,
      grossSalesCents: p.grossSalesCents,
      platformFeesCents: p.platformFeesCents,
      transferAmountCents: p.transferAmountCents,
      processingFeeCents: p.processingFeeCents,
      netTransferCents: p.netTransferCents,
      transferAmount: formatUsd(p.netTransferCents),
      processingFee: formatUsd(p.processingFeeCents),
      feeNote: p.speed === 'express' ? 'Express 1.0%' : 'Standard ACH',
      status: p.status,
      orderCount: p.orderCount,
      orderNumbers: p.orderNumbers,
      statementName: `${p.reference}.csv`,
    }));

    return {
      storeName,
      balances: {
        availableBalanceCents,
        availableOrderCount: clearedUnpaid.length,
        pendingClearanceCents,
        pendingOrderCount: pendingOrders.length,
        lifetimeDisbursedCents,
        payoutCount: payouts.length,
        totalGrossSettledCents,
        totalPlatformFeesCents,
        nextTransferDate: nextScheduledTransferDate(account.schedule),
      },
      account: {
        bankName: account.bankName,
        accountHolder: account.accountHolder,
        accountLast4: account.accountLast4,
        routingLast4: account.routingLast4,
        schedule: account.schedule,
        platformFeeBps: PLATFORM_FEE_BPS,
      },
      disbursements,
    };
  }

  async updateVendorPayoutSettings(vendorId: string, dto: UpdatePayoutSettingsDto) {
    const vendorUser = await this.authRepo.findUserById(vendorId);
    const storeName = vendorUser?.vendorProfile?.storeName ?? 'Merchant Store';
    await this.settlementsRepo.updatePayoutAccount(vendorId, storeName, dto);
    return this.getVendorPayouts(vendorId);
  }

  async requestVendorPayout(vendorId: string, dto: RequestPayoutDto) {
    const vendorUser = await this.authRepo.findUserById(vendorId);
    const storeName = vendorUser?.vendorProfile?.storeName ?? 'Merchant Store';
    const payout = await this.settlementsRepo.createDisbursement(
      vendorId,
      dto.speed ?? 'standard',
      storeName,
    );
    const overview = await this.getVendorPayouts(vendorId);
    return { payout, ...overview };
  }

  async listCombinedNotifications(
    actor: AccessTokenPayload,
    query: NotificationsQueryDto,
  ) {
    if (actor.role !== 'CUSTOMER' && actor.role !== 'VENDOR') {
      throw new ForbiddenException('Notifications are available to customers and vendors.');
    }
    const unreadOnly = query.filter === 'unread';
    const offset = query.offset ?? 0;
    const kind = query.kind ?? 'all';

    const fetchMessages =
      kind === 'orders'
        ? Promise.resolve({
            items: [] as Array<{
              conversationId: string;
              sender: string;
              preview: string;
              createdAt: Date | string;
              unread: boolean;
            }>,
          })
        : this.messagesService.listNotifications(actor, unreadOnly, 0);

    const fetchOrders =
      kind === 'messages'
        ? Promise.resolve([] as OrderNotificationRecord[])
        : this.settlementsRepo.listOrderNotifications(actor.sub, unreadOnly);

    const [msgResult, orderRows] = await Promise.all([fetchMessages, fetchOrders]);

    const messageItems = msgResult.items.map((m) => ({
      id: m.conversationId,
      kind: 'message' as const,
      conversationId: m.conversationId,
      sender: m.sender,
      title: `Message from ${m.sender}`,
      preview: m.preview,
      createdAt: m.createdAt,
      unread: m.unread,
    }));

    const orderItems = orderRows.map((n) => ({
      id: n.id,
      kind: 'order' as const,
      notificationId: n.id,
      orderId: n.orderId,
      customerOrderId: n.orderId,
      orderNumber: n.orderNumber,
      orderStatus: n.orderStatus,
      eventType: n.eventType,
      sender: n.actorName,
      title: n.title,
      preview: n.preview,
      createdAt: n.createdAt.toISOString(),
      unread: n.readAt === null,
    }));

    const combined = [...messageItems, ...orderItems].sort((a, b) => {
      const ta = new Date(a.createdAt).getTime();
      const tb = new Date(b.createdAt).getTime();
      return tb - ta || b.id.localeCompare(a.id);
    });

    return {
      items: combined.slice(offset, offset + NOTIFICATIONS_PAGE_SIZE),
      hasMore: combined.length > offset + NOTIFICATIONS_PAGE_SIZE,
    };
  }

  async unreadNotificationsSummary(actor: AccessTokenPayload) {
    const [{ unread: messagesUnread }, ordersUnread] = await Promise.all([
      this.messagesService.unreadCount(actor),
      this.settlementsRepo.countUnreadOrderNotifications(actor.sub),
    ]);
    return {
      unread: messagesUnread + ordersUnread,
      messages: messagesUnread,
      orders: ordersUnread,
    };
  }

  async markNotificationRead(actor: AccessTokenPayload, id: string) {
    const orderReadAt = await this.settlementsRepo.markOrderNotificationRead(actor.sub, id);
    if (orderReadAt) {
      const readAt = orderReadAt.toISOString();
      this.messagesRealtime.notificationRead(actor.sub, { notificationId: id, readAt });
      return { readAt };
    }
    return this.messagesService.markRead(actor, id);
  }

  async markAllNotificationsRead(actor: AccessTokenPayload) {
    const role = actor.role === 'VENDOR' ? 'VENDOR' : 'CUSTOMER';
    const [orderReadAt, convos] = await Promise.all([
      this.settlementsRepo.markAllOrderNotificationsRead(actor.sub),
      this.messagesRepo.listConversationPairs(actor.sub, role),
    ]);
    await Promise.all(
      convos.map((c) => this.messagesService.markRead(actor, c.id).catch(() => undefined)),
    );
    const readAt = orderReadAt.toISOString();
    this.messagesRealtime.notificationRead(actor.sub, {
      notificationId: null,
      all: true,
      readAt,
    });
    return { readAt };
  }

  private toVendorEnrichedOrder(
    rec: VendorStoredOrderView,
    contact?: { name: string; email: string; phone: string | null },
  ): VendorEnrichedOrderView {
    const d = rec.detail;
    const cancelled = d.status === 'CANCELLED';
    const settlement = computeOrderSettlement(d.subtotalCents, d.discountCents, cancelled);
    const customerName =
      d.deliveryAddress?.fullName ||
      d.pickupDetails?.contactName ||
      contact?.name ||
      'Customer';
    const customerPhone =
      d.deliveryAddress?.phone ||
      d.pickupDetails?.contactPhone ||
      contact?.phone ||
      'Not provided';

    return {
      ...d,
      customerContact: {
        name: customerName,
        email: contact?.email ?? '',
        phone: customerPhone,
      },
      settlement: {
        ...settlement,
        payoutId: rec.payoutId,
      },
      shippingCarrier: rec.shippingCarrier,
      trackingNumber: rec.trackingNumber,
      pickupCubby: rec.pickupCubby,
      merchantNotes: rec.merchantNotes,
    };
  }

  private buildCustomerStatusNotification(
    order: CustomerOrderDetailView,
    status: VendorUpdatableStatus,
    storeName: string,
    dto: UpdateOrderStatusDto,
  ): {
    eventType: OrderNotificationEventType;
    title: string;
    preview: string;
  } {
    switch (status) {
      case 'PACKING':
        return {
          eventType: 'order_packed',
          title: `Order #${order.orderNumber} Packed`,
          preview: `${storeName} packed your order #${order.orderNumber} and is preparing it for ${order.fulfillment === 'pickup' ? 'pickup' : 'dispatch'}.`,
        };
      case 'READY_FOR_PICKUP':
        return {
          eventType: 'order_ready_for_pickup',
          title: `Order #${order.orderNumber} Ready for Pickup`,
          preview: `Your order #${order.orderNumber} at ${storeName} is ready for pickup${dto.pickupCubby ? ` (${dto.pickupCubby})` : ''}.`,
        };
      case 'SHIPPED':
        return {
          eventType: 'order_shipped',
          title: `Order #${order.orderNumber} Shipped`,
          preview: `${storeName} shipped your order #${order.orderNumber}${dto.shippingCarrier ? ` via ${dto.shippingCarrier}` : ''}${dto.trackingNumber ? ` (Tracking: ${dto.trackingNumber})` : ''}.`,
        };
      case 'COMPLETED':
        return {
          eventType: 'order_delivered',
          title:
            order.fulfillment === 'pickup'
              ? `Order #${order.orderNumber} Picked Up`
              : `Order #${order.orderNumber} Delivered`,
          preview:
            order.fulfillment === 'pickup'
              ? `Order #${order.orderNumber} was picked up at ${storeName}. Thank you for shopping with us!`
              : `Your order #${order.orderNumber} from ${storeName} has been delivered.`,
        };
      case 'CANCELLED':
        return {
          eventType: 'order_cancelled',
          title: `Order #${order.orderNumber} Cancelled`,
          preview: `${storeName} cancelled order #${order.orderNumber}${order.cancelReason ? ` (${order.cancelReason})` : ''}.`,
        };
    }
  }

  private toRealtimeNotification(
    record: OrderNotificationRecord,
  ): OrderNotificationRealtimePayload {
    return {
      id: record.id,
      kind: 'order',
      notificationId: record.id,
      orderId: record.orderId,
      customerOrderId: record.orderId,
      orderNumber: record.orderNumber,
      orderStatus: record.orderStatus,
      eventType: record.eventType,
      sender: record.actorName,
      title: record.title,
      preview: record.preview,
      createdAt: record.createdAt.toISOString(),
      unread: record.readAt === null,
    };
  }
}
