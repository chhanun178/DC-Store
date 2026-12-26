import { randomInt, randomUUID } from 'node:crypto';
import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { AuthRepository } from '../auth/auth.repository.js';
import { DrizzleService } from '../database/drizzle.service.js';
import {
  customerProfiles,
  orderNotifications,
  orders,
  users,
  vendorPayoutAccounts,
  vendorPayouts,
  type OrderNotificationEventType,
  type PayoutCadence,
  type PayoutSpeed,
  type PayoutStatus,
} from '../database/schema.js';
import { OrdersRepository } from './orders.repository.js';

export const PLATFORM_FEE_BPS = 500; // 5.0% DC Store Platform Fee
export const EXPRESS_PAYOUT_FEE_BPS = 100; // 1.0% Express Transfer Fee

export interface OrderNotificationRecord {
  id: string;
  recipientId: string;
  recipientRole: 'CUSTOMER' | 'VENDOR';
  eventType: OrderNotificationEventType;
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  actorName: string;
  title: string;
  preview: string;
  readAt: Date | null;
  createdAt: Date;
}

export interface VendorPayoutAccountRecord {
  vendorId: string;
  bankName: string;
  accountHolder: string;
  accountLast4: string;
  routingLast4: string;
  schedule: PayoutCadence;
  updatedAt: Date;
}

export interface VendorPayoutRecord {
  id: string;
  vendorId: string;
  reference: string;
  destination: string;
  speed: PayoutSpeed;
  status: PayoutStatus;
  grossSalesCents: number;
  platformFeesCents: number;
  transferAmountCents: number;
  processingFeeCents: number;
  netTransferCents: number;
  orderCount: number;
  orderNumbers: string[];
  initiatedAt: Date;
}

export function computeOrderSettlement(
  subtotalCents: number,
  discountCents: number,
  cancelled: boolean,
) {
  if (cancelled) {
    return {
      grossSalesCents: 0,
      platformFeeBps: PLATFORM_FEE_BPS,
      platformFeeCents: 0,
      netPayoutCents: 0,
    };
  }
  const grossSalesCents = Math.max(0, subtotalCents - discountCents);
  const platformFeeCents = Math.round((grossSalesCents * PLATFORM_FEE_BPS) / 10_000);
  const netPayoutCents = Math.max(0, grossSalesCents - platformFeeCents);
  return {
    grossSalesCents,
    platformFeeBps: PLATFORM_FEE_BPS,
    platformFeeCents,
    netPayoutCents,
  };
}

@Injectable()
export class SettlementsRepository {
  private readonly memoryNotifications = new Map<string, OrderNotificationRecord>();
  private readonly memoryPayoutAccounts = new Map<string, VendorPayoutAccountRecord>();
  private readonly memoryPayouts = new Map<string, VendorPayoutRecord>();

  constructor(
    private readonly drizzle: DrizzleService,
    private readonly authRepo: AuthRepository,
    private readonly ordersRepo: OrdersRepository,
  ) {}

  private get db() {
    return this.drizzle.isEnabled ? this.drizzle.db : null;
  }

  async lookupCustomerContacts(
    customerIds: string[],
  ): Promise<Map<string, { name: string; email: string; phone: string | null }>> {
    const unique = [...new Set(customerIds)];
    const map = new Map<string, { name: string; email: string; phone: string | null }>();
    if (!unique.length) return map;

    const db = this.db;
    if (!db) {
      for (const id of unique) {
        const user = await this.authRepo.findUserById(id);
        map.set(id, {
          name: user?.customerProfile?.fullName ?? 'Customer',
          email: user?.email ?? '',
          phone: user?.phone ?? null,
        });
      }
      return map;
    }

    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        phone: users.phone,
        fullName: customerProfiles.fullName,
      })
      .from(users)
      .leftJoin(customerProfiles, eq(customerProfiles.userId, users.id))
      .where(inArray(users.id, unique));

    for (const row of rows) {
      map.set(row.id, {
        name: row.fullName ?? 'Customer',
        email: row.email,
        phone: row.phone,
      });
    }
    return map;
  }

  async createOrderNotification(input: {
    recipientId: string;
    recipientRole: 'CUSTOMER' | 'VENDOR';
    eventType: OrderNotificationEventType;
    orderId: string;
    orderNumber: string;
    orderStatus: string;
    actorName: string;
    title: string;
    preview: string;
  }): Promise<OrderNotificationRecord> {
    const now = new Date();
    const db = this.db;
    if (!db) {
      const created: OrderNotificationRecord = {
        id: randomUUID(),
        ...input,
        readAt: null,
        createdAt: now,
      };
      this.memoryNotifications.set(created.id, created);
      return created;
    }

    const [created] = await db
      .insert(orderNotifications)
      .values({
        ...input,
        createdAt: now,
      })
      .returning();
    return created!;
  }

  async listOrderNotifications(
    userId: string,
    unreadOnly: boolean,
  ): Promise<OrderNotificationRecord[]> {
    const db = this.db;
    if (!db) {
      return [...this.memoryNotifications.values()]
        .filter((n) => n.recipientId === userId && (!unreadOnly || n.readAt === null))
        .sort(
          (a, b) =>
            b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id),
        );
    }

    return db
      .select()
      .from(orderNotifications)
      .where(
        and(
          eq(orderNotifications.recipientId, userId),
          unreadOnly ? isNull(orderNotifications.readAt) : undefined,
        ),
      )
      .orderBy(desc(orderNotifications.createdAt), desc(orderNotifications.id))
      .limit(250);
  }

  async countUnreadOrderNotifications(userId: string): Promise<number> {
    const list = await this.listOrderNotifications(userId, true);
    return list.length;
  }

  async markOrderNotificationRead(
    userId: string,
    notificationId: string,
  ): Promise<Date | null> {
    const now = new Date();
    const db = this.db;
    if (!db) {
      const record = this.memoryNotifications.get(notificationId);
      if (!record || record.recipientId !== userId) return null;
      record.readAt = record.readAt ?? now;
      return record.readAt;
    }

    const [updated] = await db
      .update(orderNotifications)
      .set({ readAt: now })
      .where(
        and(
          eq(orderNotifications.id, notificationId),
          eq(orderNotifications.recipientId, userId),
        ),
      )
      .returning({ readAt: orderNotifications.readAt });

    return updated?.readAt ?? null;
  }

  async markAllOrderNotificationsRead(userId: string): Promise<Date> {
    const now = new Date();
    const db = this.db;
    if (!db) {
      for (const n of this.memoryNotifications.values()) {
        if (n.recipientId === userId && n.readAt === null) {
          n.readAt = now;
        }
      }
      return now;
    }

    await db
      .update(orderNotifications)
      .set({ readAt: now })
      .where(and(eq(orderNotifications.recipientId, userId), isNull(orderNotifications.readAt)));
    return now;
  }

  async getOrCreatePayoutAccount(
    vendorId: string,
    defaultAccountHolder: string,
  ): Promise<VendorPayoutAccountRecord> {
    const db = this.db;
    if (!db) {
      const existing = this.memoryPayoutAccounts.get(vendorId);
      if (existing) return existing;
      const created: VendorPayoutAccountRecord = {
        vendorId,
        bankName: 'Silicon Valley Bank',
        accountHolder: defaultAccountHolder,
        accountLast4: '6192',
        routingLast4: '0210',
        schedule: 'weekly',
        updatedAt: new Date(),
      };
      this.memoryPayoutAccounts.set(vendorId, created);
      return created;
    }

    const [existing] = await db
      .select()
      .from(vendorPayoutAccounts)
      .where(eq(vendorPayoutAccounts.vendorId, vendorId));
    if (existing) return existing;

    const [created] = await db
      .insert(vendorPayoutAccounts)
      .values({ vendorId, accountHolder: defaultAccountHolder })
      .onConflictDoNothing()
      .returning();
    if (created) return created;

    const [reread] = await db
      .select()
      .from(vendorPayoutAccounts)
      .where(eq(vendorPayoutAccounts.vendorId, vendorId));
    return reread!;
  }

  async updatePayoutAccount(
    vendorId: string,
    defaultAccountHolder: string,
    patch: {
      bankName?: string;
      accountHolder?: string;
      accountLast4?: string;
      routingLast4?: string;
      schedule?: PayoutCadence;
    },
  ): Promise<VendorPayoutAccountRecord> {
    const current = await this.getOrCreatePayoutAccount(vendorId, defaultAccountHolder);
    const now = new Date();
    const next: VendorPayoutAccountRecord = {
      ...current,
      ...(patch.bankName !== undefined ? { bankName: patch.bankName } : {}),
      ...(patch.accountHolder !== undefined ? { accountHolder: patch.accountHolder } : {}),
      ...(patch.accountLast4 !== undefined ? { accountLast4: patch.accountLast4 } : {}),
      ...(patch.routingLast4 !== undefined ? { routingLast4: patch.routingLast4 } : {}),
      ...(patch.schedule !== undefined ? { schedule: patch.schedule } : {}),
      updatedAt: now,
    };

    const db = this.db;
    if (!db) {
      this.memoryPayoutAccounts.set(vendorId, next);
      return next;
    }

    const [saved] = await db
      .update(vendorPayoutAccounts)
      .set({
        bankName: next.bankName,
        accountHolder: next.accountHolder,
        accountLast4: next.accountLast4,
        routingLast4: next.routingLast4,
        schedule: next.schedule,
        updatedAt: now,
      })
      .where(eq(vendorPayoutAccounts.vendorId, vendorId))
      .returning();
    return saved!;
  }

  async listVendorPayouts(vendorId: string): Promise<VendorPayoutRecord[]> {
    const db = this.db;
    if (!db) {
      return [...this.memoryPayouts.values()]
        .filter((p) => p.vendorId === vendorId)
        .sort(
          (a, b) =>
            b.initiatedAt.getTime() - a.initiatedAt.getTime() || b.id.localeCompare(a.id),
        );
    }

    return db
      .select()
      .from(vendorPayouts)
      .where(eq(vendorPayouts.vendorId, vendorId))
      .orderBy(desc(vendorPayouts.initiatedAt), desc(vendorPayouts.id));
  }

  async createDisbursement(
    vendorId: string,
    speed: PayoutSpeed,
    defaultAccountHolder: string,
  ): Promise<VendorPayoutRecord> {
    const account = await this.getOrCreatePayoutAccount(vendorId, defaultAccountHolder);
    const destination = `${account.bankName} •••• ${account.accountLast4}`;
    const now = new Date();
    const reference = `PAY-${now.getUTCFullYear()}-${String(randomInt(10000, 99999))}`;
    const db = this.db;

    if (!db) {
      const records = await this.ordersRepo.listVendorOrderRecords(vendorId);
      const eligible = records.filter(
        (r) =>
          r.detail.status === 'COMPLETED' &&
          r.payoutId === null &&
          computeOrderSettlement(r.detail.subtotalCents, r.detail.discountCents, false)
            .netPayoutCents > 0,
      );
      if (!eligible.length) {
        throw new UnprocessableEntityException({
          statusCode: 422,
          code: 'NO_AVAILABLE_BALANCE',
          message:
            'No cleared order balance is available for transfer yet. Complete and deliver active orders first.',
        });
      }

      let grossSalesCents = 0;
      let platformFeesCents = 0;
      let transferAmountCents = 0;
      for (const rec of eligible) {
        const s = computeOrderSettlement(
          rec.detail.subtotalCents,
          rec.detail.discountCents,
          false,
        );
        grossSalesCents += s.grossSalesCents;
        platformFeesCents += s.platformFeeCents;
        transferAmountCents += s.netPayoutCents;
      }
      const processingFeeCents =
        speed === 'express'
          ? Math.round((transferAmountCents * EXPRESS_PAYOUT_FEE_BPS) / 10_000)
          : 0;
      const netTransferCents = Math.max(0, transferAmountCents - processingFeeCents);

      const payout: VendorPayoutRecord = {
        id: randomUUID(),
        vendorId,
        reference,
        destination,
        speed,
        status: 'Settled',
        grossSalesCents,
        platformFeesCents,
        transferAmountCents,
        processingFeeCents,
        netTransferCents,
        orderCount: eligible.length,
        orderNumbers: eligible.map((e) => e.detail.orderNumber),
        initiatedAt: now,
      };
      this.memoryPayouts.set(payout.id, payout);
      this.ordersRepo.markMemoryOrdersDisbursed(
        eligible.map((e) => e.detail.id),
        payout.id,
      );
      return payout;
    }

    return db.transaction(async (tx) => {
      const eligible = await tx
        .select()
        .from(orders)
        .where(
          and(
            eq(orders.vendorId, vendorId),
            eq(orders.status, 'COMPLETED'),
            isNull(orders.payoutId),
          ),
        )
        .for('update');

      const payable = eligible.filter(
        (o) => computeOrderSettlement(o.subtotalCents, o.discountCents, false).netPayoutCents > 0,
      );

      if (!payable.length) {
        throw new UnprocessableEntityException({
          statusCode: 422,
          code: 'NO_AVAILABLE_BALANCE',
          message:
            'No cleared order balance is available for transfer yet. Complete and deliver active orders first.',
        });
      }

      let grossSalesCents = 0;
      let platformFeesCents = 0;
      let transferAmountCents = 0;
      for (const row of payable) {
        const s = computeOrderSettlement(row.subtotalCents, row.discountCents, false);
        grossSalesCents += s.grossSalesCents;
        platformFeesCents += s.platformFeeCents;
        transferAmountCents += s.netPayoutCents;
      }
      const processingFeeCents =
        speed === 'express'
          ? Math.round((transferAmountCents * EXPRESS_PAYOUT_FEE_BPS) / 10_000)
          : 0;
      const netTransferCents = Math.max(0, transferAmountCents - processingFeeCents);

      const [payout] = await tx
        .insert(vendorPayouts)
        .values({
          vendorId,
          reference,
          destination,
          speed,
          status: 'Settled',
          grossSalesCents,
          platformFeesCents,
          transferAmountCents,
          processingFeeCents,
          netTransferCents,
          orderCount: payable.length,
          orderNumbers: payable.map((o) => o.orderNumber),
          initiatedAt: now,
        })
        .returning();

      await tx
        .update(orders)
        .set({ payoutId: payout!.id, updatedAt: now })
        .where(
          inArray(
            orders.id,
            payable.map((o) => o.id),
          ),
        );

      return payout!;
    });
  }
}
