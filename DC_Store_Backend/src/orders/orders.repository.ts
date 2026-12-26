import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { randomBytes, randomUUID } from 'node:crypto';
import { and, asc, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import type { Fulfillment } from '../cart/cart.config.js';
import { CART_RULES } from '../cart/cart.config.js';
import {
  calculateTotals,
  evaluateCoupon,
  type CouponRecord,
} from '../cart/cart-pricing.js';
import { CartRepository } from '../cart/cart.repository.js';
import { DrizzleService } from '../database/drizzle.service.js';
import {
  cartItems,
  coupons,
  customerCarts,
  customerOrders,
  orderItems,
  orders,
  orderStatusEvents,
  products,
  users,
  vendorProfiles,
  type OrderDeliveryAddress,
  type OrderPickupDetails,
  type VendorOrderNoteSnapshot,
} from '../database/schema.js';
import { ProductsService } from '../products/products.service.js';
import { errorBody } from '../shopping/shopping-product.js';
import {
  splitOrderTotalsByVendor,
  type VendorSplitInputGroup,
} from './order-pricing.js';
import {
  CUSTOMER_CANCELLABLE_STATUSES,
  canVendorTransition,
  type CheckoutResponseView,
  type CustomerOrderDetailView,
  type CustomerOrderSummaryView,
  type OrderItemView,
  type OrderStatus,
  type OrderStatusEventView,
  type PaymentMethod,
  type PaymentStatus,
  type VendorUpdatableStatus,
} from './orders.types.js';

export interface CreateCheckoutOrderInput {
  customerId: string;
  fulfillment: Fulfillment;
  paymentMethod: PaymentMethod;
  deliveryAddress: OrderDeliveryAddress | null;
  pickupDetails: OrderPickupDetails | null;
  notes: string;
}

interface StoredOrder {
  id: string;
  checkoutGroupId: string;
  orderNumber: string;
  customerId: string;
  vendorId: string;
  sellerName: string;
  sellerSlug: string;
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
  notes: string;
  deliveryAddress: OrderDeliveryAddress | null;
  pickupDetails: OrderPickupDetails | null;
  cancelReason: string | null;
  stockRestoredAt: Date | null;
  payoutId?: string | null;
  shippingCarrier?: string | null;
  trackingNumber?: string | null;
  pickupCubby?: string | null;
  merchantNotes?: VendorOrderNoteSnapshot[];
  placedAt: Date;
  updatedAt: Date;
  items: OrderItemView[];
  events: OrderStatusEventView[];
}

export interface VendorStoredOrderView {
  detail: CustomerOrderDetailView;
  customerId: string;
  vendorId: string;
  payoutId: string | null;
  shippingCarrier: string | null;
  trackingNumber: string | null;
  pickupCubby: string | null;
  merchantNotes: VendorOrderNoteSnapshot[];
}

function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const suffix = randomBytes(3).toString('hex').toUpperCase();
  return `PM-${y}${m}${d}-${suffix}`;
}

function toSummaryView(order: StoredOrder): CustomerOrderSummaryView {
  return {
    id: order.id,
    checkoutGroupId: order.checkoutGroupId,
    orderNumber: order.orderNumber,
    status: order.status,
    fulfillment: order.fulfillment,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    currency: order.currency,
    subtotalCents: order.subtotalCents,
    discountCents: order.discountCents,
    shippingCents: order.shippingCents,
    packagingCents: order.packagingCents,
    taxCents: order.taxCents,
    totalCents: order.totalCents,
    couponCode: order.couponCode,
    seller: { name: order.sellerName, slug: order.sellerSlug },
    itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
    previewItems: order.items.slice(0, 3).map((item) => ({
      productName: item.productName,
      imageUrl: item.imageUrl,
      quantity: item.quantity,
    })),
    placedAt: order.placedAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

function toDetailView(order: StoredOrder): CustomerOrderDetailView {
  return {
    ...toSummaryView(order),
    notes: order.notes,
    deliveryAddress: order.deliveryAddress,
    pickupDetails: order.pickupDetails,
    cancelReason: order.cancelReason,
    canCancel: CUSTOMER_CANCELLABLE_STATUSES.has(order.status),
    items: order.items,
    events: order.events,
  };
}

function statusChangeNote(status: OrderStatus, fulfillment: Fulfillment, custom?: string): string {
  if (custom) return custom;
  switch (status) {
    case 'PLACED':
      return 'Order placed and awaiting store confirmation.';
    case 'PACKING':
      return 'Seller is packing your items.';
    case 'READY_FOR_PICKUP':
      return 'Ready for collection at the store counter.';
    case 'SHIPPED':
      return fulfillment === 'courier'
        ? 'Handed over to courier for delivery.'
        : 'Dispatched for fulfillment.';
    case 'COMPLETED':
      return fulfillment === 'pickup' ? 'Picked up and completed.' : 'Delivered and completed.';
    case 'CANCELLED':
      return 'Order was cancelled and stock restored.';
  }
}

@Injectable()
export class OrdersRepository {
  private readonly memoryOrders = new Map<string, StoredOrder>();

  constructor(
    private readonly drizzle: DrizzleService,
    private readonly productsService: ProductsService,
    private readonly cartRepo: CartRepository,
  ) {}

  private get db() {
    return this.drizzle.isEnabled ? this.drizzle.db : null;
  }

  async createCheckoutOrders(
    input: CreateCheckoutOrderInput,
  ): Promise<{ response: CheckoutResponseView; createdRecords: Array<{ vendorId: string; order: CustomerOrderDetailView }> }> {
    const db = this.db;
    if (!db) {
      return this.createCheckoutOrdersInMemory(input);
    }

    return db.transaction(async (tx) => {
      const [cart] = await tx
        .select()
        .from(customerCarts)
        .where(eq(customerCarts.userId, input.customerId))
        .limit(1);

      const rawItems = await tx
        .select()
        .from(cartItems)
        .where(
          and(eq(cartItems.customerId, input.customerId), eq(cartItems.savedForLater, false)),
        )
        .orderBy(asc(cartItems.createdAt));

      if (rawItems.length === 0) {
        throw new BadRequestException(
          errorBody(
            400,
            'Bad Request',
            'CART_EMPTY',
            'Your shopping cart has no active items to check out.',
          ),
        );
      }

      const sortedProductIds = [...new Set(rawItems.map((row) => row.productId))].sort();
      const lockedProducts = await tx
        .select()
        .from(products)
        .where(inArray(products.id, sortedProductIds))
        .orderBy(asc(products.id))
        .for('update');

      const productMap = new Map(lockedProducts.map((p) => [p.id, p]));
      const vendorIds = [...new Set(lockedProducts.map((p) => p.vendorId))];
      const vendorRows = vendorIds.length
        ? await tx
            .select({
              vendorId: vendorProfiles.userId,
              storeName: vendorProfiles.storeName,
              storeSlug: vendorProfiles.storeSlug,
              vendorStatus: vendorProfiles.vendorStatus,
              userActive: users.isActive,
              role: users.role,
            })
            .from(vendorProfiles)
            .innerJoin(users, eq(users.id, vendorProfiles.userId))
            .where(inArray(vendorProfiles.userId, vendorIds))
        : [];

      const vendorMap = new Map(vendorRows.map((v) => [v.vendorId, v]));

      // Validate every line before modifying any stock
      const groupsByVendor = new Map<string, VendorSplitInputGroup>();
      const pricingLines: Array<{ priceCents: number; quantity: number }> = [];

      for (const line of rawItems) {
        const product = productMap.get(line.productId);
        const seller = product ? vendorMap.get(product.vendorId) : undefined;
        const isListed = Boolean(
          product?.isActive &&
            product.type === 'product' &&
            seller?.userActive &&
            seller.role === 'VENDOR' &&
            seller.vendorStatus === 'ACTIVE',
        );

        if (!product || !seller || !isListed) {
          throw new ConflictException(
            errorBody(
              409,
              'Conflict',
              'ITEM_UNAVAILABLE',
              `${product?.name ?? 'An item in your cart'} is no longer available. Please review your cart.`,
            ),
          );
        }

        if (line.quantity < 1 || line.quantity > CART_RULES.maxQuantityPerItem) {
          throw new ConflictException(
            errorBody(
              409,
              'Conflict',
              'INVALID_QUANTITY',
              `Quantity for "${product.name}" exceeds the allowed limit.`,
            ),
          );
        }

        if (product.stock < line.quantity) {
          throw new ConflictException(
            errorBody(
              409,
              'Conflict',
              'INSUFFICIENT_STOCK',
              product.stock <= 0
                ? `"${product.name}" is out of stock.`
                : `Only ${product.stock} left in stock for "${product.name}".`,
            ),
          );
        }

        pricingLines.push({ priceCents: product.priceCents, quantity: line.quantity });

        const imageUrl = this.productsService.resolveImageUrl(product.imagePath);

        let group = groupsByVendor.get(product.vendorId);
        if (!group) {
          group = {
            vendorId: product.vendorId,
            sellerName: seller.storeName,
            sellerSlug: seller.storeSlug,
            lines: [],
          };
          groupsByVendor.set(product.vendorId, group);
        }

        group.lines.push({
          productId: product.id,
          productName: product.name,
          productSubtitle: product.subtitle,
          imageUrl,
          category: product.category,
          unitPriceCents: product.priceCents,
          quantity: line.quantity,
        });
      }

      const rawSubtotalCents = pricingLines.reduce(
        (sum, l) => sum + l.priceCents * l.quantity,
        0,
      );

      let couponRecord: CouponRecord | null = null;
      if (cart?.couponCode) {
        const [foundCoupon] = await tx
          .select()
          .from(coupons)
          .where(eq(coupons.code, cart.couponCode))
          .limit(1);
        if (foundCoupon) {
          couponRecord = {
            code: foundCoupon.code,
            description: foundCoupon.description,
            discountType: foundCoupon.discountType,
            percentOff: foundCoupon.percentOff,
            amountOffCents: foundCoupon.amountOffCents,
            minSubtotalCents: foundCoupon.minSubtotalCents,
            maxDiscountCents: foundCoupon.maxDiscountCents,
            startsAt: foundCoupon.startsAt,
            endsAt: foundCoupon.endsAt,
            isActive: foundCoupon.isActive,
          };
        }
      }

      const evaluatedCoupon = couponRecord
        ? evaluateCoupon(couponRecord, rawSubtotalCents)
        : null;
      const discountCents = evaluatedCoupon?.ok ? evaluatedCoupon.discountCents : 0;
      const appliedCouponCode =
        evaluatedCoupon?.ok && couponRecord ? couponRecord.code : null;
      const grandTotals = calculateTotals({
        lines: pricingLines,
        discountCents,
        fulfillment: input.fulfillment,
      });

      const vendorGroups = [...groupsByVendor.values()];
      const splitOrders = splitOrderTotalsByVendor(vendorGroups, grandTotals);

      // Deduct stock atomically in deterministic productId order
      const now = new Date();
      for (const line of [...rawItems].sort((a, b) => a.productId.localeCompare(b.productId))) {
        const [updated] = await tx
          .update(products)
          .set({
            stock: sql`${products.stock} - ${line.quantity}`,
            updatedAt: now,
          })
          .where(and(eq(products.id, line.productId), gte(products.stock, line.quantity)))
          .returning({ id: products.id, name: products.name });

        if (!updated) {
          throw new ConflictException(
            errorBody(
              409,
              'Conflict',
              'INSUFFICIENT_STOCK',
              'Stock changed during checkout. Please refresh your cart.',
            ),
          );
        }
      }

      const checkoutGroupId = randomUUID();
      const paymentStatus: PaymentStatus = input.paymentMethod === 'card' ? 'PAID' : 'PENDING';
      const createdRecords: Array<{ vendorId: string; order: CustomerOrderDetailView }> = [];

      for (const split of splitOrders) {
        const orderId = randomUUID();
        const orderNumber = generateOrderNumber();

        await tx.insert(orders).values({
          id: orderId,
          checkoutGroupId,
          orderNumber,
          customerId: input.customerId,
          vendorId: split.vendorId,
          sellerName: split.sellerName,
          sellerSlug: split.sellerSlug,
          status: 'PLACED',
          fulfillment: input.fulfillment,
          paymentMethod: input.paymentMethod,
          paymentStatus,
          currency: CART_RULES.currency,
          subtotalCents: split.subtotalCents,
          discountCents: split.discountCents,
          shippingCents: split.shippingCents,
          packagingCents: split.packagingCents,
          taxCents: split.taxCents,
          totalCents: split.totalCents,
          couponCode: split.discountCents > 0 ? appliedCouponCode : null,
          notes: input.notes,
          deliveryAddress: input.deliveryAddress,
          pickupDetails: input.pickupDetails,
          placedAt: now,
          updatedAt: now,
        });

        const itemRows = split.items.map((item) => ({
          id: randomUUID(),
          orderId,
          productId: item.productId,
          productName: item.productName,
          productSubtitle: item.productSubtitle,
          imageUrl: item.imageUrl,
          category: item.category,
          unitPriceCents: item.unitPriceCents,
          quantity: item.quantity,
          lineTotalCents: item.lineTotalCents,
          createdAt: now,
        }));
        await tx.insert(orderItems).values(itemRows);

        const initialEvent = {
          id: randomUUID(),
          orderId,
          status: 'PLACED' as OrderStatus,
          note: statusChangeNote('PLACED', input.fulfillment),
          actorRole: 'CUSTOMER' as const,
          createdAt: now,
        };
        await tx.insert(orderStatusEvents).values(initialEvent);

        const stored: StoredOrder = {
          id: orderId,
          checkoutGroupId,
          orderNumber,
          customerId: input.customerId,
          vendorId: split.vendorId,
          sellerName: split.sellerName,
          sellerSlug: split.sellerSlug,
          status: 'PLACED',
          fulfillment: input.fulfillment,
          paymentMethod: input.paymentMethod,
          paymentStatus,
          currency: CART_RULES.currency,
          subtotalCents: split.subtotalCents,
          discountCents: split.discountCents,
          shippingCents: split.shippingCents,
          packagingCents: split.packagingCents,
          taxCents: split.taxCents,
          totalCents: split.totalCents,
          couponCode: split.discountCents > 0 ? appliedCouponCode : null,
          notes: input.notes,
          deliveryAddress: input.deliveryAddress,
          pickupDetails: input.pickupDetails,
          cancelReason: null,
          stockRestoredAt: null,
          placedAt: now,
          updatedAt: now,
          items: itemRows.map((row) => ({
            id: row.id,
            productId: row.productId,
            productName: row.productName,
            productSubtitle: row.productSubtitle,
            imageUrl: row.imageUrl,
            category: row.category,
            unitPriceCents: row.unitPriceCents,
            quantity: row.quantity,
            lineTotalCents: row.lineTotalCents,
          })),
          events: [
            {
              id: initialEvent.id,
              status: initialEvent.status,
              note: initialEvent.note,
              actorRole: initialEvent.actorRole,
              createdAt: initialEvent.createdAt.toISOString(),
            },
          ],
        };

        createdRecords.push({ vendorId: split.vendorId, order: toDetailView(stored) });
      }

      // Clear active cart lines (preserving saved-for-later items) and reset coupon
      await tx
        .delete(cartItems)
        .where(
          and(eq(cartItems.customerId, input.customerId), eq(cartItems.savedForLater, false)),
        );
      if (cart) {
        await tx
          .update(customerCarts)
          .set({ couponCode: null, fulfillment: input.fulfillment, updatedAt: now })
          .where(eq(customerCarts.userId, input.customerId));
      }

      return {
        response: {
          checkoutGroupId,
          summary: {
            currency: CART_RULES.currency,
            orderCount: createdRecords.length,
            subtotalCents: grandTotals.subtotalCents,
            discountCents: grandTotals.discountCents,
            shippingCents: grandTotals.shippingCents,
            packagingCents: grandTotals.packagingCents,
            taxCents: grandTotals.taxCents,
            totalCents: grandTotals.totalCents,
            couponCode: appliedCouponCode,
          },
          orders: createdRecords.map((entry) => entry.order),
        },
        createdRecords,
      };
    });
  }

  private async createCheckoutOrdersInMemory(
    input: CreateCheckoutOrderInput,
  ): Promise<{ response: CheckoutResponseView; createdRecords: Array<{ vendorId: string; order: CustomerOrderDetailView }> }> {
    const [settings, allItems] = await Promise.all([
      this.cartRepo.getSettings(input.customerId),
      this.cartRepo.listItems(input.customerId),
    ]);
    const activeItems = allItems.filter((item) => !item.savedForLater);

    if (activeItems.length === 0) {
      throw new BadRequestException(
        errorBody(
          400,
          'Bad Request',
          'CART_EMPTY',
          'Your shopping cart has no active items to check out.',
        ),
      );
    }

    const productMap = await this.productsService.findShoppableWithVendor(
      activeItems.map((item) => item.productId),
    );

    const groupsByVendor = new Map<string, VendorSplitInputGroup>();
    const pricingLines: Array<{ priceCents: number; quantity: number }> = [];

    for (const line of activeItems) {
      const product = productMap.get(line.productId);
      if (!product || !product.isListed || product.type !== 'product') {
        throw new ConflictException(
          errorBody(
            409,
            'Conflict',
            'ITEM_UNAVAILABLE',
            `${product?.name ?? 'An item in your cart'} is no longer available. Please review your cart.`,
          ),
        );
      }

      if (line.quantity < 1 || line.quantity > CART_RULES.maxQuantityPerItem) {
        throw new ConflictException(
          errorBody(
            409,
            'Conflict',
            'INVALID_QUANTITY',
            `Quantity for "${product.name}" exceeds the allowed limit.`,
          ),
        );
      }

      if (product.stock < line.quantity) {
        throw new ConflictException(
          errorBody(
            409,
            'Conflict',
            'INSUFFICIENT_STOCK',
            product.stock <= 0
              ? `"${product.name}" is out of stock.`
              : `Only ${product.stock} left in stock for "${product.name}".`,
          ),
        );
      }

      pricingLines.push({ priceCents: product.priceCents, quantity: line.quantity });

      let group = groupsByVendor.get(product.vendorId);
      if (!group) {
        group = {
          vendorId: product.vendorId,
          sellerName: product.sellerName,
          sellerSlug: product.sellerSlug,
          lines: [],
        };
        groupsByVendor.set(product.vendorId, group);
      }
      group.lines.push({
        productId: product.id,
        productName: product.name,
        productSubtitle: product.subtitle,
        imageUrl: product.imageUrl,
        category: product.category,
        unitPriceCents: product.priceCents,
        quantity: line.quantity,
      });
    }

    const rawSubtotalCents = pricingLines.reduce((sum, l) => sum + l.priceCents * l.quantity, 0);
    const couponRecord = settings.couponCode
      ? await this.cartRepo.findCoupon(settings.couponCode)
      : null;
    const evaluated = couponRecord ? evaluateCoupon(couponRecord, rawSubtotalCents) : null;
    const discountCents = evaluated?.ok ? evaluated.discountCents : 0;
    const appliedCouponCode = evaluated?.ok && couponRecord ? couponRecord.code : null;
    const grandTotals = calculateTotals({
      lines: pricingLines,
      discountCents,
      fulfillment: input.fulfillment,
    });

    const splitOrders = splitOrderTotalsByVendor([...groupsByVendor.values()], grandTotals);

    const reservation = await this.productsService.reserveMemoryStock(
      activeItems.map((item) => ({ productId: item.productId, quantity: item.quantity })),
    );
    if (!reservation.ok) {
      throw new ConflictException(
        errorBody(
          409,
          'Conflict',
          reservation.code,
          reservation.code === 'ITEM_UNAVAILABLE'
            ? `${reservation.productName} is no longer available.`
            : reservation.availableStock <= 0
              ? `"${reservation.productName}" is out of stock.`
              : `Only ${reservation.availableStock} left in stock for "${reservation.productName}".`,
        ),
      );
    }

    const now = new Date();
    const checkoutGroupId = randomUUID();
    const paymentStatus: PaymentStatus = input.paymentMethod === 'card' ? 'PAID' : 'PENDING';
    const createdRecords: Array<{ vendorId: string; order: CustomerOrderDetailView }> = [];

    for (const split of splitOrders) {
      const orderId = randomUUID();
      const orderNumber = generateOrderNumber();
      const stored: StoredOrder = {
        id: orderId,
        checkoutGroupId,
        orderNumber,
        customerId: input.customerId,
        vendorId: split.vendorId,
        sellerName: split.sellerName,
        sellerSlug: split.sellerSlug,
        status: 'PLACED',
        fulfillment: input.fulfillment,
        paymentMethod: input.paymentMethod,
        paymentStatus,
        currency: CART_RULES.currency,
        subtotalCents: split.subtotalCents,
        discountCents: split.discountCents,
        shippingCents: split.shippingCents,
        packagingCents: split.packagingCents,
        taxCents: split.taxCents,
        totalCents: split.totalCents,
        couponCode: split.discountCents > 0 ? appliedCouponCode : null,
        notes: input.notes,
        deliveryAddress: input.deliveryAddress,
        pickupDetails: input.pickupDetails,
        cancelReason: null,
        stockRestoredAt: null,
        placedAt: now,
        updatedAt: now,
        items: split.items.map((item) => ({
          id: randomUUID(),
          productId: item.productId,
          productName: item.productName,
          productSubtitle: item.productSubtitle,
          imageUrl: item.imageUrl,
          category: item.category,
          unitPriceCents: item.unitPriceCents,
          quantity: item.quantity,
          lineTotalCents: item.lineTotalCents,
        })),
        events: [
          {
            id: randomUUID(),
            status: 'PLACED',
            note: statusChangeNote('PLACED', input.fulfillment),
            actorRole: 'CUSTOMER',
            createdAt: now.toISOString(),
          },
        ],
      };

      this.memoryOrders.set(orderId, stored);
      createdRecords.push({ vendorId: split.vendorId, order: toDetailView(stored) });
    }

    await this.cartRepo.clearActive(input.customerId);
    await this.cartRepo.updateSettings(input.customerId, {
      couponCode: null,
      fulfillment: input.fulfillment,
    });

    return {
      response: {
        checkoutGroupId,
        summary: {
          currency: CART_RULES.currency,
          orderCount: createdRecords.length,
          subtotalCents: grandTotals.subtotalCents,
          discountCents: grandTotals.discountCents,
          shippingCents: grandTotals.shippingCents,
          packagingCents: grandTotals.packagingCents,
          taxCents: grandTotals.taxCents,
          totalCents: grandTotals.totalCents,
          couponCode: appliedCouponCode,
        },
        orders: createdRecords.map((entry) => entry.order),
      },
      createdRecords,
    };
  }

  async listCustomerOrders(
    customerId: string,
    status?: OrderStatus,
    page = 1,
  ): Promise<{ orders: Array<CustomerOrderSummaryView | typeof customerOrders.$inferSelect>; hasMore: boolean }> {
    const pageSize = 20;
    const offset = Math.max(0, page - 1) * pageSize;
    const db = this.db;
    if (!db) {
      const all = [...this.memoryOrders.values()]
        .filter((o) => o.customerId === customerId && (!status || o.status === status))
        .sort((a, b) => b.placedAt.getTime() - a.placedAt.getTime())
        .map(toSummaryView);
      const sliced = all.slice(offset, offset + pageSize + 1);
      return {
        orders: sliced.slice(0, pageSize),
        hasMore: sliced.length > pageSize,
      };
    }

    const where = status
      ? and(eq(orders.customerId, customerId), eq(orders.status, status))
      : eq(orders.customerId, customerId);

    const rows = await db
      .select()
      .from(orders)
      .where(where)
      .orderBy(desc(orders.placedAt), desc(orders.id))
      .limit(pageSize + 1)
      .offset(offset);

    if (rows.length > 0) {
      const hasMore = rows.length > pageSize;
      const pageRows = rows.slice(0, pageSize);
      const orderIds = pageRows.map((r) => r.id);
      const itemsRows = await db
        .select()
        .from(orderItems)
        .where(inArray(orderItems.orderId, orderIds))
        .orderBy(asc(orderItems.createdAt));

      const itemsByOrder = new Map<string, OrderItemView[]>();
      for (const item of itemsRows) {
        const list = itemsByOrder.get(item.orderId) ?? [];
        list.push({
          id: item.id,
          productId: item.productId,
          productName: item.productName,
          productSubtitle: item.productSubtitle,
          imageUrl: item.imageUrl,
          category: item.category,
          unitPriceCents: item.unitPriceCents,
          quantity: item.quantity,
          lineTotalCents: item.lineTotalCents,
        });
        itemsByOrder.set(item.orderId, list);
      }

      return {
        orders: pageRows.map((row) =>
          toSummaryView({
            ...(row as unknown as StoredOrder),
            items: itemsByOrder.get(row.id) ?? [],
            events: [],
          }),
        ),
        hasMore,
      };
    }

    // Legacy customer_orders fallback (used by customer-profile integration when no status filter is active)
    if (!status) {
      const legacyRows = await db
        .select()
        .from(customerOrders)
        .where(eq(customerOrders.customerId, customerId))
        .orderBy(desc(customerOrders.placedAt), desc(customerOrders.id))
        .limit(pageSize + 1)
        .offset(offset);
      return {
        orders: legacyRows.slice(0, pageSize),
        hasMore: legacyRows.length > pageSize,
      };
    }

    return { orders: [], hasMore: false };
  }

  async getCustomerOrderOrLegacy(
    customerId: string,
    orderId: string,
  ): Promise<
    | { kind: 'order'; order: CustomerOrderDetailView }
    | { kind: 'legacy'; legacy: typeof customerOrders.$inferSelect }
    | null
  > {
    const db = this.db;
    if (!db) {
      const order = this.memoryOrders.get(orderId);
      if (!order || order.customerId !== customerId) return null;
      return { kind: 'order', order: toDetailView(order) };
    }

    const [row] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.customerId, customerId)))
      .limit(1);
    if (row) {
      return { kind: 'order', order: await this.hydrateDbOrderDetail(row) };
    }

    const [legacy] = await db
      .select()
      .from(customerOrders)
      .where(and(eq(customerOrders.id, orderId), eq(customerOrders.customerId, customerId)))
      .limit(1);
    if (legacy) {
      return { kind: 'legacy', legacy };
    }

    return null;
  }

  async listVendorOrders(
    vendorId: string,
    status?: OrderStatus,
  ): Promise<CustomerOrderDetailView[]> {
    const db = this.db;
    if (!db) {
      return [...this.memoryOrders.values()]
        .filter((o) => o.vendorId === vendorId && (!status || o.status === status))
        .sort((a, b) => b.placedAt.getTime() - a.placedAt.getTime())
        .map(toDetailView);
    }

    const where = status
      ? and(eq(orders.vendorId, vendorId), eq(orders.status, status))
      : eq(orders.vendorId, vendorId);

    const rows = await db
      .select()
      .from(orders)
      .where(where)
      .orderBy(desc(orders.placedAt));

    if (rows.length === 0) return [];
    const orderIds = rows.map((r) => r.id);
    const [itemsRows, eventRows] = await Promise.all([
      db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)).orderBy(asc(orderItems.createdAt)),
      db.select().from(orderStatusEvents).where(inArray(orderStatusEvents.orderId, orderIds)).orderBy(asc(orderStatusEvents.createdAt)),
    ]);

    const itemsByOrder = new Map<string, OrderItemView[]>();
    for (const item of itemsRows) {
      const list = itemsByOrder.get(item.orderId) ?? [];
      list.push({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        productSubtitle: item.productSubtitle,
        imageUrl: item.imageUrl,
        category: item.category,
        unitPriceCents: item.unitPriceCents,
        quantity: item.quantity,
        lineTotalCents: item.lineTotalCents,
      });
      itemsByOrder.set(item.orderId, list);
    }

    const eventsByOrder = new Map<string, OrderStatusEventView[]>();
    for (const ev of eventRows) {
      const list = eventsByOrder.get(ev.orderId) ?? [];
      list.push({
        id: ev.id,
        status: ev.status as OrderStatus,
        note: ev.note,
        actorRole: ev.actorRole as 'CUSTOMER' | 'VENDOR' | 'SYSTEM',
        createdAt: ev.createdAt.toISOString(),
      });
      eventsByOrder.set(ev.orderId, list);
    }

    return rows.map((row) =>
      toDetailView({
        ...(row as unknown as StoredOrder),
        items: itemsByOrder.get(row.id) ?? [],
        events: eventsByOrder.get(row.id) ?? [],
      }),
    );
  }

  async cancelCustomerOrder(
    customerId: string,
    orderId: string,
    reason?: string,
  ): Promise<{ order: CustomerOrderDetailView; vendorId: string } | null> {
    const db = this.db;
    if (!db) {
      const order = this.memoryOrders.get(orderId);
      if (!order || order.customerId !== customerId) return null;
      if (!CUSTOMER_CANCELLABLE_STATUSES.has(order.status)) {
        throw new ConflictException(
          errorBody(
            409,
            'Conflict',
            'ORDER_NOT_CANCELLABLE',
            `Orders in ${order.status} status cannot be cancelled by the customer.`,
          ),
        );
      }

      const now = new Date();
      order.status = 'CANCELLED';
      order.cancelReason = reason?.trim() || 'Cancelled by customer';
      order.updatedAt = now;
      if (!order.stockRestoredAt) {
        this.productsService.restoreMemoryStock(
          order.items
            .filter((item): item is OrderItemView & { productId: string } => Boolean(item.productId))
            .map((item) => ({ productId: item.productId, quantity: item.quantity })),
        );
        order.stockRestoredAt = now;
      }
      order.events.push({
        id: randomUUID(),
        status: 'CANCELLED',
        note: order.cancelReason,
        actorRole: 'CUSTOMER',
        createdAt: now.toISOString(),
      });

      return { order: toDetailView(order), vendorId: order.vendorId };
    }

    return db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.customerId, customerId)))
        .for('update')
        .limit(1);

      if (!row) return null;
      if (!CUSTOMER_CANCELLABLE_STATUSES.has(row.status as OrderStatus)) {
        throw new ConflictException(
          errorBody(
            409,
            'Conflict',
            'ORDER_NOT_CANCELLABLE',
            `Orders in ${row.status} status cannot be cancelled by the customer.`,
          ),
        );
      }

      const now = new Date();
      const cancelReason = reason?.trim() || 'Cancelled by customer';

      const [updatedOrder] = await tx
        .update(orders)
        .set({
          status: 'CANCELLED',
          cancelReason,
          stockRestoredAt: row.stockRestoredAt ?? now,
          updatedAt: now,
        })
        .where(and(eq(orders.id, orderId), eq(orders.customerId, customerId)))
        .returning();

      const itemRows = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId))
        .orderBy(asc(orderItems.createdAt));

      if (!row.stockRestoredAt) {
        for (const item of [...itemRows].sort((a, b) =>
          (a.productId ?? '').localeCompare(b.productId ?? ''),
        )) {
          if (!item.productId) continue;
          await tx
            .update(products)
            .set({
              stock: sql`${products.stock} + ${item.quantity}`,
              updatedAt: now,
            })
            .where(eq(products.id, item.productId));
        }
      }

      await tx.insert(orderStatusEvents).values({
        id: randomUUID(),
        orderId,
        status: 'CANCELLED',
        note: cancelReason,
        actorRole: 'CUSTOMER',
        createdAt: now,
      });

      const detail = await this.hydrateDbOrderDetailWithTx(tx, updatedOrder, itemRows);
      return { order: detail, vendorId: updatedOrder.vendorId };
    });
  }

  async updateVendorOrderStatus(
    vendorId: string,
    orderId: string,
    nextStatus: VendorUpdatableStatus,
    note?: string,
  ): Promise<{ order: CustomerOrderDetailView; customerId: string } | null> {
    const db = this.db;
    if (!db) {
      const order = this.memoryOrders.get(orderId);
      if (!order || order.vendorId !== vendorId) return null;
      if (!canVendorTransition(order.status, nextStatus, order.fulfillment)) {
        throw new ConflictException(
          errorBody(
            409,
            'Conflict',
            'INVALID_ORDER_TRANSITION',
            `Cannot change ${order.fulfillment} order from ${order.status} to ${nextStatus}.`,
          ),
        );
      }

      const now = new Date();
      order.status = nextStatus;
      order.updatedAt = now;
      if (nextStatus === 'COMPLETED') {
        order.paymentStatus = 'PAID';
      }
      if (nextStatus === 'CANCELLED') {
        order.cancelReason = note?.trim() || 'Cancelled by seller';
        if (!order.stockRestoredAt) {
          this.productsService.restoreMemoryStock(
            order.items
              .filter((item): item is OrderItemView & { productId: string } => Boolean(item.productId))
              .map((item) => ({ productId: item.productId, quantity: item.quantity })),
          );
          order.stockRestoredAt = now;
        }
      }
      order.events.push({
        id: randomUUID(),
        status: nextStatus,
        note: statusChangeNote(nextStatus, order.fulfillment, note?.trim()),
        actorRole: 'VENDOR',
        createdAt: now.toISOString(),
      });
      return { order: toDetailView(order), customerId: order.customerId };
    }

    return db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.vendorId, vendorId)))
        .for('update')
        .limit(1);

      if (!row) return null;
      if (
        !canVendorTransition(
          row.status as OrderStatus,
          nextStatus,
          row.fulfillment as Fulfillment,
        )
      ) {
        throw new ConflictException(
          errorBody(
            409,
            'Conflict',
            'INVALID_ORDER_TRANSITION',
            `Cannot change ${row.fulfillment} order from ${row.status} to ${nextStatus}.`,
          ),
        );
      }

      const now = new Date();
      const cancelReason =
        nextStatus === 'CANCELLED' ? note?.trim() || 'Cancelled by seller' : row.cancelReason;

      const [updatedOrder] = await tx
        .update(orders)
        .set({
          status: nextStatus,
          paymentStatus: nextStatus === 'COMPLETED' ? 'PAID' : row.paymentStatus,
          cancelReason,
          stockRestoredAt:
            nextStatus === 'CANCELLED' ? (row.stockRestoredAt ?? now) : row.stockRestoredAt,
          updatedAt: now,
        })
        .where(and(eq(orders.id, orderId), eq(orders.vendorId, vendorId), isNull(orders.stockRestoredAt)))
        .returning()
        .then(async (rows) => {
          if (rows.length > 0) return rows;
          return tx
            .update(orders)
            .set({
              status: nextStatus,
              paymentStatus: nextStatus === 'COMPLETED' ? 'PAID' : row.paymentStatus,
              cancelReason,
              updatedAt: now,
            })
            .where(and(eq(orders.id, orderId), eq(orders.vendorId, vendorId)))
            .returning();
        });

      const itemRows = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId))
        .orderBy(asc(orderItems.createdAt));

      if (nextStatus === 'CANCELLED' && !row.stockRestoredAt) {
        for (const item of [...itemRows].sort((a, b) =>
          (a.productId ?? '').localeCompare(b.productId ?? ''),
        )) {
          if (!item.productId) continue;
          await tx
            .update(products)
            .set({
              stock: sql`${products.stock} + ${item.quantity}`,
              updatedAt: now,
            })
            .where(eq(products.id, item.productId));
        }
      }

      await tx.insert(orderStatusEvents).values({
        id: randomUUID(),
        orderId,
        status: nextStatus,
        note: statusChangeNote(nextStatus, row.fulfillment as Fulfillment, note?.trim()),
        actorRole: 'VENDOR',
        createdAt: now,
      });

      const detail = await this.hydrateDbOrderDetailWithTx(tx, updatedOrder, itemRows);
      return { order: detail, customerId: updatedOrder.customerId };
    });
  }

  private async hydrateDbOrderDetail(
    row: typeof orders.$inferSelect,
  ): Promise<CustomerOrderDetailView> {
    const db = this.db!;
    const [itemRows, eventRows] = await Promise.all([
      db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, row.id))
        .orderBy(asc(orderItems.createdAt)),
      db
        .select()
        .from(orderStatusEvents)
        .where(eq(orderStatusEvents.orderId, row.id))
        .orderBy(asc(orderStatusEvents.createdAt)),
    ]);

    return this.buildDetailViewFromRows(row, itemRows, eventRows);
  }

  private async hydrateDbOrderDetailWithTx(
    tx: Parameters<Parameters<NonNullable<typeof this.db>['transaction']>[0]>[0],
    row: typeof orders.$inferSelect,
    itemRows: Array<typeof orderItems.$inferSelect>,
  ): Promise<CustomerOrderDetailView> {
    const eventRows = await tx
      .select()
      .from(orderStatusEvents)
      .where(eq(orderStatusEvents.orderId, row.id))
      .orderBy(asc(orderStatusEvents.createdAt));

    return this.buildDetailViewFromRows(row, itemRows, eventRows);
  }

  /** Extended vendor-side order query preserving customerId, payoutId, carrier/tracking, and notes. */
  async listVendorOrderRecords(
    vendorId: string,
    status?: OrderStatus,
  ): Promise<VendorStoredOrderView[]> {
    const db = this.db;
    if (!db) {
      return [...this.memoryOrders.values()]
        .filter((o) => o.vendorId === vendorId && (!status || o.status === status))
        .sort((a, b) => b.placedAt.getTime() - a.placedAt.getTime())
        .map((o) => ({
          detail: toDetailView(o),
          customerId: o.customerId,
          vendorId: o.vendorId,
          payoutId: o.payoutId ?? null,
          shippingCarrier: o.shippingCarrier ?? null,
          trackingNumber: o.trackingNumber ?? null,
          pickupCubby: o.pickupCubby ?? null,
          merchantNotes: o.merchantNotes ?? [],
        }));
    }

    const where = status
      ? and(eq(orders.vendorId, vendorId), eq(orders.status, status))
      : eq(orders.vendorId, vendorId);

    const rows = await db
      .select()
      .from(orders)
      .where(where)
      .orderBy(desc(orders.placedAt));
    if (!rows.length) return [];

    const orderIds = rows.map((r) => r.id);
    const [itemsRows, eventRows] = await Promise.all([
      db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)).orderBy(asc(orderItems.createdAt)),
      db.select().from(orderStatusEvents).where(inArray(orderStatusEvents.orderId, orderIds)).orderBy(asc(orderStatusEvents.createdAt)),
    ]);

    const itemsByOrder = new Map<string, OrderItemView[]>();
    for (const item of itemsRows) {
      const list = itemsByOrder.get(item.orderId) ?? [];
      list.push({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        productSubtitle: item.productSubtitle,
        imageUrl: item.imageUrl,
        category: item.category,
        unitPriceCents: item.unitPriceCents,
        quantity: item.quantity,
        lineTotalCents: item.lineTotalCents,
      });
      itemsByOrder.set(item.orderId, list);
    }

    const eventsByOrder = new Map<string, OrderStatusEventView[]>();
    for (const ev of eventRows) {
      const list = eventsByOrder.get(ev.orderId) ?? [];
      list.push({
        id: ev.id,
        status: ev.status as OrderStatus,
        note: ev.note,
        actorRole: ev.actorRole as 'CUSTOMER' | 'VENDOR' | 'SYSTEM',
        createdAt: ev.createdAt.toISOString(),
      });
      eventsByOrder.set(ev.orderId, list);
    }

    return rows.map((row) => ({
      detail: toDetailView({
        ...(row as unknown as StoredOrder),
        items: itemsByOrder.get(row.id) ?? [],
        events: eventsByOrder.get(row.id) ?? [],
      }),
      customerId: row.customerId,
      vendorId: row.vendorId,
      payoutId: row.payoutId ?? null,
      shippingCarrier: row.shippingCarrier ?? null,
      trackingNumber: row.trackingNumber ?? null,
      pickupCubby: row.pickupCubby ?? null,
      merchantNotes: row.merchantNotes ?? [],
    }));
  }

  async setVendorFulfillmentMeta(
    vendorId: string,
    orderId: string,
    patch: {
      shippingCarrier?: string;
      trackingNumber?: string;
      pickupCubby?: string;
    },
  ): Promise<void> {
    const hasChanges =
      patch.shippingCarrier !== undefined ||
      patch.trackingNumber !== undefined ||
      patch.pickupCubby !== undefined;
    if (!hasChanges) return;

    const db = this.db;
    if (!db) {
      const order = this.memoryOrders.get(orderId);
      if (!order || order.vendorId !== vendorId) return;
      if (patch.shippingCarrier !== undefined) order.shippingCarrier = patch.shippingCarrier;
      if (patch.trackingNumber !== undefined) order.trackingNumber = patch.trackingNumber;
      if (patch.pickupCubby !== undefined) order.pickupCubby = patch.pickupCubby;
      return;
    }

    await db
      .update(orders)
      .set({
        ...(patch.shippingCarrier !== undefined ? { shippingCarrier: patch.shippingCarrier } : {}),
        ...(patch.trackingNumber !== undefined ? { trackingNumber: patch.trackingNumber } : {}),
        ...(patch.pickupCubby !== undefined ? { pickupCubby: patch.pickupCubby } : {}),
      })
      .where(and(eq(orders.id, orderId), eq(orders.vendorId, vendorId)));
  }

  async appendVendorMerchantNote(
    vendorId: string,
    orderId: string,
    note: VendorOrderNoteSnapshot,
  ): Promise<VendorStoredOrderView | null> {
    const db = this.db;
    if (!db) {
      const order = this.memoryOrders.get(orderId);
      if (!order || order.vendorId !== vendorId) return null;
      order.merchantNotes = [...(order.merchantNotes ?? []), note];
      order.updatedAt = new Date();
      return {
        detail: toDetailView(order),
        customerId: order.customerId,
        vendorId: order.vendorId,
        payoutId: order.payoutId ?? null,
        shippingCarrier: order.shippingCarrier ?? null,
        trackingNumber: order.trackingNumber ?? null,
        pickupCubby: order.pickupCubby ?? null,
        merchantNotes: order.merchantNotes,
      };
    }

    const [row] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.vendorId, vendorId)));
    if (!row) return null;

    const nextNotes = [...(row.merchantNotes ?? []), note];
    await db
      .update(orders)
      .set({ merchantNotes: nextNotes, updatedAt: new Date() })
      .where(eq(orders.id, row.id));

    const all = await this.listVendorOrderRecords(vendorId);
    return all.find((o) => o.detail.id === orderId) ?? null;
  }

  /** Marks completed unpaid vendor orders with `payoutId` in memory mode. */
  markMemoryOrdersDisbursed(orderIds: string[], payoutId: string): void {
    const now = new Date();
    for (const id of orderIds) {
      const order = this.memoryOrders.get(id);
      if (order) {
        order.payoutId = payoutId;
        order.updatedAt = now;
      }
    }
  }

  private buildDetailViewFromRows(
    row: typeof orders.$inferSelect,
    itemRows: Array<typeof orderItems.$inferSelect>,
    eventRows: Array<typeof orderStatusEvents.$inferSelect>,
  ): CustomerOrderDetailView {
    return toDetailView({
      ...(row as unknown as StoredOrder),
      items: itemRows.map((item) => ({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        productSubtitle: item.productSubtitle,
        imageUrl: item.imageUrl,
        category: item.category,
        unitPriceCents: item.unitPriceCents,
        quantity: item.quantity,
        lineTotalCents: item.lineTotalCents,
      })),
      events: eventRows.map((ev) => ({
        id: ev.id,
        status: ev.status as OrderStatus,
        note: ev.note,
        actorRole: ev.actorRole as 'CUSTOMER' | 'VENDOR' | 'SYSTEM',
        createdAt: ev.createdAt.toISOString(),
      })),
    });
  }
}
