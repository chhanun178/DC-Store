import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type {
  BusinessCategory,
  Role,
  VendorStatus,
} from '../auth/auth.types.js';

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull().unique(),
    phone: text('phone'),
    passwordHash: text('password_hash'),
    authProvider: text('auth_provider')
      .$type<'LOCAL' | 'GOOGLE'>()
      .notNull()
      .default('LOCAL'),
    googleId: text('google_id').unique(),
    role: text('role').$type<Role>().notNull(),
    isEmailVerified: boolean('is_email_verified').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('idx_users_email').on(table.email)],
);

export const customerProfiles = pgTable('customer_profiles', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  fullName: text('full_name').notNull(),
  loyaltyPoints: integer('loyalty_points').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const shoppingStates = pgTable('customer_shopping_states', {
  userId: uuid('user_id').primaryKey().references(() => customerProfiles.userId, { onDelete: 'cascade' }),
  revision: integer('revision').notNull(),
  data: jsonb('data').notNull(),
});

export const customerAvatars = pgTable('customer_avatars', {
  customerId: uuid('customer_id')
    .primaryKey()
    .references(() => customerProfiles.userId, { onDelete: 'cascade' }),
  objectKey: text('object_key').notNull(),
});

export const customerPets = pgTable(
  'customer_pets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customerProfiles.userId, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    species: text('species').notNull(),
    breed: text('breed').notNull().default(''),
    birthDate: date('birth_date'),
    photoKey: text('photo_key'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_customer_pets_owner').on(table.customerId, table.createdAt)],
);

export const customerAddresses = pgTable(
  'customer_addresses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customerProfiles.userId, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    recipient: text('recipient').notNull(),
    line1: text('line_1').notNull(),
    line2: text('line_2').notNull().default(''),
    city: text('city').notNull(),
    region: text('region').notNull().default(''),
    postalCode: text('postal_code').notNull().default(''),
    country: text('country').notNull(),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_customer_addresses_owner').on(table.customerId, table.createdAt),
    uniqueIndex('uq_customer_addresses_default')
      .on(table.customerId)
      .where(sql`${table.isDefault}`),
  ],
);

export interface CustomerOrderItem {
  name: string;
  quantity: number;
  lineTotalCents: number;
}

export type CustomerOrderStatus =
  | 'pending'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export const customerOrders = pgTable(
  'customer_orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customerProfiles.userId, { onDelete: 'cascade' }),
    orderNumber: text('order_number').notNull().unique(),
    status: text('status').$type<CustomerOrderStatus>().notNull(),
    totalCents: integer('total_cents').notNull(),
    items: jsonb('items').$type<CustomerOrderItem[]>().notNull().default([]),
    placedAt: timestamp('placed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_customer_orders_recent').on(table.customerId, table.placedAt.desc(), table.id.desc()),
    check(
      'customer_orders_status_check',
      sql`${table.status} in ('pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')`,
    ),
    check('customer_orders_total_check', sql`${table.totalCents} >= 0`),
    check('customer_orders_items_check', sql`jsonb_typeof(${table.items}) = 'array'`),
  ],
);

export const vendorProfiles = pgTable('vendor_profiles', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  ownerName: text('owner_name').notNull(),
  storeName: text('store_name').notNull(),
  storeSlug: text('store_slug').notNull().unique(),
  businessCategory: text('business_category')
    .$type<BusinessCategory>()
    .notNull(),
  taxOrLicenseId: text('tax_or_license_id').notNull(),
  vendorStatus: text('vendor_status')
    .$type<VendorStatus>()
    .notNull()
    .default('ACTIVE'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const products = pgTable(
  'products',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    vendorId: uuid('vendor_id')
      .notNull()
      .references(() => vendorProfiles.userId, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    subtitle: text('subtitle').notNull().default(''),
    type: text('type').$type<'product' | 'service'>().notNull(),
    category: text('category').notNull(),
    petType: text('pet_type')
      .$type<'all' | 'dogs' | 'cats' | 'other'>()
      .notNull()
      .default('all'),
    priceCents: integer('price_cents').notNull(),
    costCents: integer('cost_cents').notNull(),
    stock: integer('stock').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    imagePath: text('image_path'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('idx_products_vendor_created').on(
      table.vendorId,
      table.createdAt.desc(),
      table.id.desc(),
    ),
    index('idx_products_vendor_category').on(table.vendorId, table.category),
    index('idx_products_vendor_image').on(table.vendorId, table.imagePath),
    check('products_type_check', sql`${table.type} in ('product', 'service')`),
    check(
      'products_pet_type_check',
      sql`${table.petType} in ('all', 'dogs', 'cats', 'other')`,
    ),
    check(
      'products_price_check',
      sql`${table.priceCents} between 1 and 99999999`,
    ),
    check(
      'products_cost_check',
      sql`${table.costCents} between 0 and 99999999`,
    ),
    check('products_stock_check', sql`${table.stock} between 0 and 1000000`),
  ],
);

export const refreshSessions = pgTable(
  'refresh_sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    isRevoked: boolean('is_revoked').notNull().default(false),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('idx_refresh_sessions_user_id').on(table.userId),
    index('idx_refresh_sessions_expires_at').on(table.expiresAt),
  ],
);

export const emailOtpCodes = pgTable(
  'email_otp_codes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    codeHash: text('code_hash').notNull(),
    purpose: text('purpose')
      .$type<'EMAIL_VERIFICATION' | 'PASSWORD_RESET'>()
      .notNull()
      .default('EMAIL_VERIFICATION'),
    attempts: integer('attempts').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('idx_email_otp_codes_email').on(table.email),
    index('idx_email_otp_codes_user_id').on(table.userId),
  ],
);

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customerProfiles.userId, { onDelete: 'cascade' }),
    vendorId: uuid('vendor_id')
      .notNull()
      .references(() => vendorProfiles.userId, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => products.id, {
      onDelete: 'set null',
    }),
    customerLastReadAt: timestamp('customer_last_read_at', {
      withTimezone: true,
    }),
    vendorLastReadAt: timestamp('vendor_last_read_at', { withTimezone: true }),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('uq_conversations_customer_vendor').on(
      table.customerId,
      table.vendorId,
    ),
    index('idx_conversations_customer_recent').on(
      table.customerId,
      table.lastMessageAt.desc(),
    ),
    index('idx_conversations_vendor_recent').on(
      table.vendorId,
      table.lastMessageAt.desc(),
    ),
  ],
);

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('idx_messages_conversation_created').on(
      table.conversationId,
      table.createdAt,
    ),
    check(
      'messages_body_length_check',
      sql`char_length(${table.body}) between 1 and 2000`,
    ),
  ],
);

// --- Cart & Favorites (customer shopping, server-authoritative) ---------------
// Prices are never stored here: totals always use the live products.price_cents.

export const coupons = pgTable(
  'coupons',
  {
    code: text('code').primaryKey(),
    description: text('description').notNull().default(''),
    discountType: text('discount_type').$type<'PERCENT' | 'FIXED'>().notNull(),
    percentOff: integer('percent_off'),
    amountOffCents: integer('amount_off_cents'),
    minSubtotalCents: integer('min_subtotal_cents').notNull().default(0),
    maxDiscountCents: integer('max_discount_cents'),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check('coupons_code_check', sql`${table.code} ~ '^[A-Z0-9_-]{3,30}$'`),
    check(
      'coupons_discount_check',
      sql`(${table.discountType} = 'PERCENT' and ${table.percentOff} between 1 and 100 and ${table.amountOffCents} is null)
        or (${table.discountType} = 'FIXED' and ${table.amountOffCents} between 1 and 99999999 and ${table.percentOff} is null)`,
    ),
    check('coupons_min_subtotal_check', sql`${table.minSubtotalCents} >= 0`),
    check(
      'coupons_max_discount_check',
      sql`${table.maxDiscountCents} is null or ${table.maxDiscountCents} > 0`,
    ),
  ],
);

export const customerCarts = pgTable(
  'customer_carts',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => customerProfiles.userId, { onDelete: 'cascade' }),
    couponCode: text('coupon_code').references(() => coupons.code, {
      onDelete: 'set null',
      onUpdate: 'cascade',
    }),
    fulfillment: text('fulfillment')
      .$type<'courier' | 'pickup'>()
      .notNull()
      .default('courier'),
    notes: text('notes').notNull().default(''),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'customer_carts_fulfillment_check',
      sql`${table.fulfillment} in ('courier', 'pickup')`,
    ),
    check('customer_carts_notes_check', sql`char_length(${table.notes}) <= 300`),
  ],
);

export const cartItems = pgTable(
  'cart_items',
  {
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customerProfiles.userId, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull(),
    savedForLater: boolean('saved_for_later').notNull().default(false),
    petId: text('pet_id').notNull().default('unassigned'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.customerId, table.productId] }),
    index('idx_cart_items_product').on(table.productId),
    check('cart_items_quantity_check', sql`${table.quantity} between 1 and 10`),
    check('cart_items_pet_id_check', sql`char_length(${table.petId}) between 1 and 40`),
  ],
);

export const favorites = pgTable(
  'favorites',
  {
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customerProfiles.userId, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.customerId, table.productId] }),
    index('idx_favorites_customer_created').on(
      table.customerId,
      table.createdAt.desc(),
    ),
    index('idx_favorites_product').on(table.productId),
  ],
);

export const usersRelations = relations(users, ({ one, many }) => ({
  customerProfile: one(customerProfiles, {
    fields: [users.id],
    references: [customerProfiles.userId],
  }),
  vendorProfile: one(vendorProfiles, {
    fields: [users.id],
    references: [vendorProfiles.userId],
  }),
  refreshSessions: many(refreshSessions),
  otpCodes: many(emailOtpCodes),
}));

export const customerProfilesRelations = relations(
  customerProfiles,
  ({ one }) => ({
    user: one(users, {
      fields: [customerProfiles.userId],
      references: [users.id],
    }),
  }),
);

export const vendorProfilesRelations = relations(vendorProfiles, ({ one }) => ({
  user: one(users, {
    fields: [vendorProfiles.userId],
    references: [users.id],
  }),
}));

export const refreshSessionsRelations = relations(
  refreshSessions,
  ({ one }) => ({
    user: one(users, {
      fields: [refreshSessions.userId],
      references: [users.id],
    }),
  }),
);

export const emailOtpCodesRelations = relations(emailOtpCodes, ({ one }) => ({
  user: one(users, {
    fields: [emailOtpCodes.userId],
    references: [users.id],
  }),
}));

export interface OrderDeliveryAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  region?: string;
  postalCode?: string;
}

export interface OrderPickupDetails {
  contactName: string;
  contactPhone: string;
  pickupWindow?: string;
}

export interface VendorOrderNoteSnapshot {
  id: string;
  author: string;
  timestamp: string;
  text: string;
}

export type PayoutCadence = 'daily' | 'weekly' | 'monthly';
export type PayoutSpeed = 'standard' | 'express';
export type PayoutStatus = 'Settled' | 'Processing' | 'Scheduled';
export type OrderNotificationEventType =
  | 'order_placed'
  | 'order_packed'
  | 'order_ready_for_pickup'
  | 'order_shipped'
  | 'order_delivered'
  | 'order_cancelled';

export const vendorPayoutAccounts = pgTable('vendor_payout_accounts', {
  vendorId: uuid('vendor_id')
    .primaryKey()
    .references(() => vendorProfiles.userId, { onDelete: 'cascade' }),
  bankName: text('bank_name').notNull().default('Silicon Valley Bank'),
  accountHolder: text('account_holder').notNull(),
  accountLast4: text('account_last4').notNull().default('6192'),
  routingLast4: text('routing_last4').notNull().default('0210'),
  schedule: text('schedule').$type<PayoutCadence>().notNull().default('weekly'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const vendorPayouts = pgTable(
  'vendor_payouts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    vendorId: uuid('vendor_id')
      .notNull()
      .references(() => vendorProfiles.userId, { onDelete: 'cascade' }),
    reference: text('reference').notNull().unique(),
    destination: text('destination').notNull(),
    speed: text('speed').$type<PayoutSpeed>().notNull().default('standard'),
    status: text('status').$type<PayoutStatus>().notNull().default('Settled'),
    grossSalesCents: integer('gross_sales_cents').notNull(),
    platformFeesCents: integer('platform_fees_cents').notNull(),
    transferAmountCents: integer('transfer_amount_cents').notNull(),
    processingFeeCents: integer('processing_fee_cents').notNull().default(0),
    netTransferCents: integer('net_transfer_cents').notNull(),
    orderCount: integer('order_count').notNull().default(0),
    orderNumbers: jsonb('order_numbers').$type<string[]>().notNull().default([]),
    initiatedAt: timestamp('initiated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_vendor_payouts_vendor_recent').on(table.vendorId, table.initiatedAt),
  ],
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    checkoutGroupId: uuid('checkout_group_id').notNull(),
    orderNumber: text('order_number').notNull().unique(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    vendorId: uuid('vendor_id')
      .notNull()
      .references(() => vendorProfiles.userId, { onDelete: 'restrict' }),
    sellerName: text('seller_name').notNull(),
    sellerSlug: text('seller_slug').notNull(),
    status: text('status').notNull().default('PLACED'),
    fulfillment: text('fulfillment').notNull(),
    paymentMethod: text('payment_method').notNull(),
    paymentStatus: text('payment_status').notNull().default('PENDING'),
    currency: text('currency').notNull().default('USD'),
    subtotalCents: integer('subtotal_cents').notNull(),
    discountCents: integer('discount_cents').notNull().default(0),
    shippingCents: integer('shipping_cents').notNull().default(0),
    packagingCents: integer('packaging_cents').notNull().default(0),
    taxCents: integer('tax_cents').notNull().default(0),
    totalCents: integer('total_cents').notNull(),
    couponCode: text('coupon_code'),
    notes: text('notes').notNull().default(''),
    deliveryAddress: jsonb('delivery_address').$type<OrderDeliveryAddress | null>(),
    pickupDetails: jsonb('pickup_details').$type<OrderPickupDetails | null>(),
    cancelReason: text('cancel_reason'),
    stockRestoredAt: timestamp('stock_restored_at', { withTimezone: true }),
    payoutId: uuid('payout_id').references(() => vendorPayouts.id, { onDelete: 'set null' }),
    shippingCarrier: text('shipping_carrier'),
    trackingNumber: text('tracking_number'),
    pickupCubby: text('pickup_cubby'),
    merchantNotes: jsonb('merchant_notes').$type<VendorOrderNoteSnapshot[]>().notNull().default([]),
    placedAt: timestamp('placed_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_orders_customer_placed').on(table.customerId, table.placedAt),
    index('idx_orders_vendor_placed').on(table.vendorId, table.placedAt),
    index('idx_orders_checkout_group').on(table.checkoutGroupId),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
    productName: text('product_name').notNull(),
    productSubtitle: text('product_subtitle').notNull().default(''),
    imageUrl: text('image_url'),
    category: text('category').notNull().default(''),
    unitPriceCents: integer('unit_price_cents').notNull(),
    quantity: integer('quantity').notNull(),
    lineTotalCents: integer('line_total_cents').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_order_items_order').on(table.orderId)],
);

export const orderStatusEvents = pgTable(
  'order_status_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    status: text('status').notNull(),
    note: text('note').notNull().default(''),
    actorRole: text('actor_role').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_order_status_events_order').on(table.orderId, table.createdAt)],
);

export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(users, {
    fields: [orders.customerId],
    references: [users.id],
  }),
  vendor: one(vendorProfiles, {
    fields: [orders.vendorId],
    references: [vendorProfiles.userId],
  }),
  items: many(orderItems),
  events: many(orderStatusEvents),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
}));

export const orderStatusEventsRelations = relations(orderStatusEvents, ({ one }) => ({
  order: one(orders, {
    fields: [orderStatusEvents.orderId],
    references: [orders.id],
  }),
}));

export const orderNotifications = pgTable(
  'order_notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    recipientId: uuid('recipient_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    recipientRole: text('recipient_role').$type<'CUSTOMER' | 'VENDOR'>().notNull(),
    eventType: text('event_type').$type<OrderNotificationEventType>().notNull(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    orderNumber: text('order_number').notNull(),
    orderStatus: text('order_status').notNull(),
    actorName: text('actor_name').notNull(),
    title: text('title').notNull(),
    preview: text('preview').notNull(),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_order_notifications_recipient_recent').on(table.recipientId, table.createdAt),
  ],
);

export const schema = {
  shoppingStates,
  users,
  customerProfiles,
  customerAvatars,
  customerPets,
  customerAddresses,
  customerOrders,
  vendorProfiles,
  products,
  refreshSessions,
  emailOtpCodes,
  conversations,
  messages,
  coupons,
  customerCarts,
  cartItems,
  favorites,
  orders,
  orderItems,
  orderStatusEvents,
  vendorPayoutAccounts,
  vendorPayouts,
  orderNotifications,
  usersRelations,
  customerProfilesRelations,
  vendorProfilesRelations,
  refreshSessionsRelations,
  emailOtpCodesRelations,
  ordersRelations,
  orderItemsRelations,
  orderStatusEventsRelations,
};
