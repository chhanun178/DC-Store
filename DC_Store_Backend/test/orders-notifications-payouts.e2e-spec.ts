import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { OtpMailerService } from '../src/auth/otp-mailer.service.js';

describe('Real-Time Order Notifications, Vendor Orders Sync, Sales & Payouts (e2e, in-memory)', () => {
  let app: INestApplication;
  let baseUrl: string;
  let customerToken: string;
  let outsiderToken: string;
  let vendorToken: string;
  let otherVendorToken: string;
  let adminToken: string;

  let productA: { id: string; name: string; priceCents: number; stock: number };
  let productB: { id: string; name: string; priceCents: number; stock: number };

  const sockets: Socket[] = [];
  const otps = new Map<string, string>();

  const http = () => request(app.getHttpServer());
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  const login = async (email: string, password: string) =>
    (await http().post('/api/v1/auth/login').send({ email, password }).expect(200))
      .body.accessToken as string;

  const connectSocket = (
    token: string,
    namespace: '/messages' | '/orders' = '/messages',
    origin = 'http://localhost:3000',
  ) =>
    new Promise<Socket>((resolve, reject) => {
      const socket = io(`${baseUrl}${namespace}`, {
        auth: { token },
        transports: ['websocket'],
        extraHeaders: { Origin: origin },
        reconnection: false,
        forceNew: true,
      });
      sockets.push(socket);
      socket.once('connect', () => resolve(socket));
      socket.once('connect_error', (err) => reject(err));
    });

  const nextEvent = <T>(socket: Socket, event: string, timeoutMs = 2500) =>
    new Promise<T>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(`timeout waiting for ${event}`)),
        timeoutMs,
      );
      socket.once(event, (payload: T) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });

  const expectNoEvent = (socket: Socket, event: string, ms = 300) =>
    new Promise<void>((resolve, reject) => {
      const handler = () => reject(new Error(`unexpected ${event}`));
      socket.once(event, handler);
      setTimeout(() => {
        socket.off(event, handler);
        resolve();
      }, ms);
    });

  beforeAll(async () => {
    vi.stubEnv('DATABASE_URL', '');
    vi.stubEnv('SEED_DEMO_ACCOUNTS', 'true');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(OtpMailerService)
      .useValue({
        sendVerificationOtp: async (email: string, otp: string) => {
          otps.set(email, otp);
        },
        sendPasswordResetOtp: async () => undefined,
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.listen(0);
    const { port } = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;

    customerToken = await login('customer@petmall.com', 'PetLover2026!');
    vendorToken = await login('partner@happypaws.shop', 'VendorPass2026!');
    adminToken = await login('admin@petmall.com', 'AdminPass2026!');

    const outsiderEmail = 'outsider.notifs@example.com';
    await http()
      .post('/api/v1/auth/register')
      .send({ fullName: 'Outsider Buyer', email: outsiderEmail, password: 'Password123!' })
      .expect(201);
    outsiderToken = (
      await http()
        .post('/api/v1/auth/verify-otp')
        .send({ email: outsiderEmail, otp: otps.get(outsiderEmail) })
        .expect(200)
    ).body.accessToken as string;

    await http()
      .post('/api/v1/auth/admin/vendors')
      .set(auth(adminToken))
      .send({
        email: 'other.vendor@petmall.com',
        phone: '+855 12 998 877',
        password: 'OtherVendorPassword123!',
        ownerName: 'Second Owner',
        storeName: 'Second Pet Shop',
        businessCategory: 'ACCESSORIES',
        taxOrLicenseId: 'TAX-992211',
      })
      .expect(201);
    otherVendorToken = await login('other.vendor@petmall.com', 'OtherVendorPassword123!');

    productA = (
      await http()
        .post('/api/v1/vendor/products')
        .set(auth(vendorToken))
        .send({
          name: 'Artisan Chamomile Balm',
          type: 'product',
          category: 'Balms',
          petType: 'dogs',
          priceCents: 2500, // $25.00
          costCents: 500,   // $5.00 (80% gross margin)
          stock: 10,
        })
        .expect(201)
    ).body;

    productB = (
      await http()
        .post('/api/v1/vendor/products')
        .set(auth(vendorToken))
        .send({
          name: 'Calming Lavender Dropper',
          type: 'product',
          category: 'Supplements',
          petType: 'all',
          priceCents: 2000, // $20.00
          costCents: 500,   // $5.00 (75% gross margin)
          stock: 8,
        })
        .expect(201)
    ).body;
  });

  afterAll(async () => {
    for (const s of sockets) s.disconnect();
    vi.unstubAllEnvs();
    await app?.close();
  });

  it('starts with zero vendor orders, sales, and payouts (no static data)', async () => {
    const ordersRes = await http()
      .get('/api/v1/vendor/orders')
      .set(auth(vendorToken))
      .expect(200);
    expect(ordersRes.body.orders).toEqual([]);
    expect(ordersRes.body.counts.all).toBe(0);

    const salesRes = await http()
      .get('/api/v1/vendor/sales')
      .set(auth(vendorToken))
      .expect(200);
    expect(salesRes.body.stats.grossSalesCents).toBe(0);
    expect(salesRes.body.transactions).toEqual([]);
    expect(salesRes.body.topOfferings).toEqual([]);

    const payoutsRes = await http()
      .get('/api/v1/vendor/payouts')
      .set(auth(vendorToken))
      .expect(200);
    expect(payoutsRes.body.balances).toMatchObject({
      availableBalanceCents: 0,
      pendingClearanceCents: 0,
      lifetimeDisbursedCents: 0,
      payoutCount: 0,
    });
    expect(payoutsRes.body.disbursements).toEqual([]);
  });

  it('alerts vendor on incoming order/payment and alerts customer across packed, shipped, and delivered transitions', async () => {
    const vendorMsgSocket = await connectSocket(vendorToken, '/messages');
    const vendorOrdSocket = await connectSocket(vendorToken, '/orders');
    const customerMsgSocket = await connectSocket(customerToken, '/messages');
    const outsiderSocket = await connectSocket(outsiderToken, '/messages');

    // Add 2x $25.00 = $50.00 to cart
    await http()
      .post('/api/v1/customer/cart/items')
      .set(auth(customerToken))
      .send({ productId: productA.id, quantity: 2 })
      .expect(200);

    const vendorNotifMsg = nextEvent<{ eventType: string; orderNumber: string; unread: boolean }>(
      vendorMsgSocket,
      'order:notification',
    );
    const vendorNotifOrd = nextEvent<{ eventType: string; orderNumber: string }>(
      vendorOrdSocket,
      'order:notification',
    );
    const outsiderSilent = expectNoEvent(outsiderSocket, 'order:notification');

    const checkout = await http()
      .post('/api/v1/customer/checkout')
      .set(auth(customerToken))
      .send({
        fulfillment: 'courier',
        paymentMethod: 'card',
        deliveryAddress: {
          fullName: 'Alex Rivera',
          phone: '+855 12 345 678',
          line1: '42 Riverside Blvd',
          city: 'Phnom Penh',
        },
        notes: 'Please ring gate bell',
      })
      .expect(201);

    await outsiderSilent;
    const orderId = checkout.body.orders[0].id as string;
    const orderNumber = checkout.body.orders[0].orderNumber as string;

    expect(await vendorNotifMsg).toMatchObject({
      eventType: 'order_placed',
      orderNumber,
      unread: true,
    });
    expect(await vendorNotifOrd).toMatchObject({
      eventType: 'order_placed',
      orderNumber,
    });

    // Enriched vendor order list includes customerContact & 5.0% settlement breakdown without leaking customerId
    const vendorList = await http()
      .get('/api/v1/vendor/orders')
      .set(auth(vendorToken))
      .expect(200);
    expect(vendorList.body.orders).toHaveLength(1);
    expect(JSON.stringify(vendorList.body)).not.toMatch(/customerId|vendorId/);
    expect(vendorList.body.orders[0]).toMatchObject({
      id: orderId,
      status: 'PLACED',
      customerContact: { name: 'Alex Rivera', email: 'customer@petmall.com' },
      settlement: {
        grossSalesCents: 5000,
        platformFeeBps: 500,
        platformFeeCents: 250,
        netPayoutCents: 4750,
      },
    });

    // Foreign vendor cannot touch this order
    await http()
      .patch(`/api/v1/vendor/orders/${orderId}/status`)
      .set(auth(otherVendorToken))
      .send({ status: 'PACKING' })
      .expect(404);

    // 1) PACKING (packed) -> customer alerted & customer order synced
    const packedP = nextEvent<{ eventType: string; orderStatus: string }>(
      customerMsgSocket,
      'order:notification',
    );
    await http()
      .patch(`/api/v1/vendor/orders/${orderId}/status`)
      .set(auth(vendorToken))
      .send({ status: 'PACKING' })
      .expect(200);
    expect(await packedP).toMatchObject({
      eventType: 'order_packed',
      orderStatus: 'PACKING',
    });

    // 2) SHIPPED -> customer alerted with carrier & tracking, synced to customer order page
    const shippedP = nextEvent<{ eventType: string; orderStatus: string; preview: string }>(
      customerMsgSocket,
      'order:notification',
    );
    await http()
      .patch(`/api/v1/vendor/orders/${orderId}/status`)
      .set(auth(vendorToken))
      .send({
        status: 'SHIPPED',
        shippingCarrier: 'UPS Ground',
        trackingNumber: '1Z999888777',
      })
      .expect(200);
    const shippedAlert = await shippedP;
    expect(shippedAlert).toMatchObject({
      eventType: 'order_shipped',
      orderStatus: 'SHIPPED',
    });
    expect(shippedAlert.preview).toContain('1Z999888777');

    const custOrderShipped = await http()
      .get(`/api/v1/customer/orders/${orderId}`)
      .set(auth(customerToken))
      .expect(200);
    expect(custOrderShipped.body.order.status).toBe('SHIPPED');

    // 3) COMPLETED (delivered) -> customer alerted & funds move to Available Balance
    const deliveredP = nextEvent<{ eventType: string; orderStatus: string }>(
      customerMsgSocket,
      'order:notification',
    );
    await http()
      .patch(`/api/v1/vendor/orders/${orderId}/status`)
      .set(auth(vendorToken))
      .send({ status: 'COMPLETED' })
      .expect(200);
    expect(await deliveredP).toMatchObject({
      eventType: 'order_delivered',
      orderStatus: 'COMPLETED',
    });
  });

  it('alerts customer on ready_for_pickup and cancelled transitions, and computes real sales settlements & payout disbursements', async () => {
    const customerMsgSocket = await connectSocket(customerToken, '/messages');

    // Pickup order ($20.00) -> READY_FOR_PICKUP
    await http()
      .patch('/api/v1/customer/cart')
      .set(auth(customerToken))
      .send({ fulfillment: 'pickup' })
      .expect(200);
    await http()
      .post('/api/v1/customer/cart/items')
      .set(auth(customerToken))
      .send({ productId: productB.id, quantity: 1 })
      .expect(200);

    const pickupCheckout = await http()
      .post('/api/v1/customer/checkout')
      .set(auth(customerToken))
      .send({
        fulfillment: 'pickup',
        paymentMethod: 'pay_on_pickup',
        pickupDetails: { contactName: 'Alex Rivera', contactPhone: '+855 12 345 678' },
      })
      .expect(201);
    const pickupOrderId = pickupCheckout.body.orders[0].id as string;

    const readyP = nextEvent<{ eventType: string; orderStatus: string; preview: string }>(
      customerMsgSocket,
      'order:notification',
    );
    await http()
      .patch(`/api/v1/vendor/orders/${pickupOrderId}/status`)
      .set(auth(vendorToken))
      .send({ status: 'READY_FOR_PICKUP', pickupCubby: 'Front Desk Cubby #05' })
      .expect(200);
    const readyAlert = await readyP;
    expect(readyAlert).toMatchObject({
      eventType: 'order_ready_for_pickup',
      orderStatus: 'READY_FOR_PICKUP',
    });
    expect(readyAlert.preview).toContain('Front Desk Cubby #05');

    // Third order ($20.00) -> vendor cancels -> customer notified & excluded from gross sales
    await http()
      .post('/api/v1/customer/cart/items')
      .set(auth(customerToken))
      .send({ productId: productB.id, quantity: 1 })
      .expect(200);
    const cancelCheckout = await http()
      .post('/api/v1/customer/checkout')
      .set(auth(customerToken))
      .send({
        fulfillment: 'pickup',
        paymentMethod: 'card',
        pickupDetails: { contactName: 'Alex Rivera', contactPhone: '+855 12 345 678' },
      })
      .expect(201);
    const cancelOrderId = cancelCheckout.body.orders[0].id as string;

    const cancelP = nextEvent<{ eventType: string; orderStatus: string }>(
      customerMsgSocket,
      'order:notification',
    );
    await http()
      .patch(`/api/v1/vendor/orders/${cancelOrderId}/status`)
      .set(auth(vendorToken))
      .send({ status: 'CANCELLED', note: 'Out of batch jar' })
      .expect(200);
    expect(await cancelP).toMatchObject({
      eventType: 'order_cancelled',
      orderStatus: 'CANCELLED',
    });

    // Verify real /api/v1/vendor/sales:
    // Non-cancelled orders: $50.00 (completed) + $20.00 (ready_for_pickup) = $70.00 (7000 cents)
    // Platform fees (5.0%): 250 + 100 = 350 cents
    // Net payouts: 4750 + 1900 = 6650 cents
    const sales = await http()
      .get('/api/v1/vendor/sales?period=30d')
      .set(auth(vendorToken))
      .expect(200);
    expect(sales.body.stats).toMatchObject({
      grossSalesCents: 7000,
      platformFeesCents: 350,
      netPayoutsCents: 6650,
      orderCount: 2,
      averageOrderValueCents: 3500,
    });
    expect(sales.body.topOfferings[0]).toMatchObject({
      rank: 1,
      name: 'Artisan Chamomile Balm',
      unitsSold: 2,
      revenueCents: 5000,
      marginPercent: 80,
    });
    expect(sales.body.topOfferings[1]).toMatchObject({
      rank: 2,
      name: 'Calming Lavender Dropper',
      unitsSold: 1,
      revenueCents: 2000,
      marginPercent: 75,
    });

    // Verify /api/v1/vendor/payouts:
    // Completed order #1 ($47.50 = 4750 cents) is Available; Ready-for-pickup order #2 ($19.00 = 1900 cents) is Pending
    await http()
      .patch('/api/v1/vendor/payouts/settings')
      .set(auth(vendorToken))
      .send({ bankName: 'ABA Bank', accountLast4: '8842', schedule: 'daily' })
      .expect(200);

    const beforePayout = await http()
      .get('/api/v1/vendor/payouts')
      .set(auth(vendorToken))
      .expect(200);
    expect(beforePayout.body.balances).toMatchObject({
      availableBalanceCents: 4750,
      pendingClearanceCents: 1900,
      lifetimeDisbursedCents: 0,
    });

    const disbursed = await http()
      .post('/api/v1/vendor/payouts/disburse')
      .set(auth(vendorToken))
      .send({ speed: 'standard' })
      .expect(201);
    expect(disbursed.body.payout).toMatchObject({
      destination: 'ABA Bank •••• 8842',
      grossSalesCents: 5000,
      platformFeesCents: 250,
      transferAmountCents: 4750,
      netTransferCents: 4750,
      status: 'Settled',
    });
    expect(disbursed.body.balances).toMatchObject({
      availableBalanceCents: 0,
      pendingClearanceCents: 1900,
      lifetimeDisbursedCents: 4750,
      payoutCount: 1,
    });

    // Read-all notifications clears unread count
    await http()
      .post('/api/v1/notifications/read-all')
      .set(auth(customerToken))
      .expect(200);
    const unreadSummary = await http()
      .get('/api/v1/notifications/unread-count')
      .set(auth(customerToken))
      .expect(200);
    expect(unreadSummary.body.unread).toBe(0);
  });
});
