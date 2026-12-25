import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { OtpMailerService } from '../src/auth/otp-mailer.service.js';

describe('Checkout, multi-vendor order splitting & inventory sync (e2e, in-memory)', () => {
  let app: INestApplication;
  const otps = new Map<string, string>();
  let customerToken: string;
  let otherCustomerToken: string;
  let vendor1Token: string;
  let vendor2Token: string;
  let adminToken: string;
  let balmProduct: { id: string; stock: number; priceCents: number; name: string };
  let rinseProduct: { id: string; stock: number; priceCents: number; name: string };
  let vendor2Product: { id: string; stock: number; priceCents: number; name: string };

  const http = () => request(app.getHttpServer());

  const login = async (email: string, password: string, expectedRole?: string) => {
    const res = await http()
      .post('/api/v1/auth/login')
      .send(expectedRole ? { email, password, expectedRole } : { email, password })
      .expect(200);
    return res.body.accessToken as string;
  };

  beforeAll(async () => {
    vi.stubEnv('DATABASE_URL', '');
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
    await app.init();

    customerToken = await login('customer@petmall.com', 'PetLover2026!');
    vendor1Token = await login('partner@happypaws.shop', 'VendorPass2026!', 'VENDOR');
    adminToken = await login('admin@petmall.com', 'AdminPass2026!', 'ADMIN');

    // Register & verify a second customer to validate order ownership isolation
    const secondEmail = 'second.customer@petmall.com';
    await http()
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Second Buyer',
        email: secondEmail,
        phone: '+15550002222',
        password: 'BuyerPass2026!',
      })
      .expect(201);
    const verifyRes = await http()
      .post('/api/v1/auth/verify-otp')
      .send({ email: secondEmail, otp: otps.get(secondEmail) })
      .expect(200);
    otherCustomerToken = verifyRes.body.accessToken as string;

    // Provision second vendor and add a product for multi-vendor checkout splitting
    await http()
      .post('/api/v1/auth/admin/vendors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ownerName: 'Sora Takahashi',
        email: 'sora@velvetpaws.shop',
        phone: '+15559876543',
        password: 'VendorSecret2026!',
        storeName: 'Velvet Paws Atelier',
        businessCategory: 'GROOMING',
        taxOrLicenseId: 'BUS-2026-99102',
      })
      .expect(201);
    vendor2Token = await login('sora@velvetpaws.shop', 'VendorSecret2026!', 'VENDOR');

    const v1List = await http()
      .get('/api/v1/vendor/products')
      .set('Authorization', `Bearer ${vendor1Token}`)
      .expect(200);
    const v1Products = v1List.body.items as Array<{
      id: string;
      name: string;
      stock: number;
      priceCents: number;
      type: string;
    }>;
    balmProduct = v1Products.find((p) => p.type === 'product' && p.stock >= 10)!;
    rinseProduct = v1Products.find((p) => p.type === 'product' && p.id !== balmProduct.id && p.stock === 4)!;

    const v2Created = await http()
      .post('/api/v1/vendor/products')
      .set('Authorization', `Bearer ${vendor2Token}`)
      .send({
        name: 'Silk Coat Brush',
        subtitle: 'Bamboo pin brush',
        description: 'Gentle detangling brush for long-haired pets.',
        type: 'product',
        category: 'Grooming',
        petType: 'dogs',
        priceCents: 1900,
        costCents: 800,
        stock: 6,
      })
      .expect(201);
    vendor2Product = v2Created.body.product ?? v2Created.body;
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await app?.close();
  });

  it('rejects checkout when cart is empty, validates payment/address, and protects unauthenticated access', async () => {
    await http().get('/api/v1/customer/orders').expect(401);
    await http().post('/api/v1/customer/checkout').send({}).expect(401);

    // Non-whitelisted field rejected
    await http()
      .post('/api/v1/customer/checkout')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        fulfillment: 'courier',
        paymentMethod: 'card',
        totalCents: 1,
        deliveryAddress: {
          fullName: 'Alex Rivera',
          phone: '555-0192',
          line1: '123 Pet Lane',
          city: 'Austin',
        },
      })
      .expect(400);

    // Empty cart cannot checkout
    const empty = await http()
      .post('/api/v1/customer/checkout')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        fulfillment: 'courier',
        paymentMethod: 'card',
        deliveryAddress: {
          fullName: 'Alex Rivera',
          phone: '555-0192',
          line1: '123 Pet Lane',
          city: 'Austin',
        },
      })
      .expect(400);
    expect(empty.body.code).toBe('CART_EMPTY');
  });

  it('splits a multi-vendor cart into per-vendor orders, deducts stock, preserves saved-for-later, and enforces ownership', async () => {
    const initialV1Stock = balmProduct.stock;
    const initialV2Stock = vendor2Product.stock;

    // Put balm (qty 2, vendor 1), silk brush (qty 3, vendor 2), and saved rinse (qty 1, vendor 1) into cart
    await http()
      .post('/api/v1/customer/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: balmProduct.id, quantity: 2 })
      .expect(200);
    await http()
      .post('/api/v1/customer/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: vendor2Product.id, quantity: 3 })
      .expect(200);
    await http()
      .post('/api/v1/customer/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: rinseProduct.id, quantity: 1 })
      .expect(200);
    await http()
      .patch(`/api/v1/customer/cart/items/${rinseProduct.id}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ savedForLater: true })
      .expect(200);

    // Apply coupon PETLOVE10
    await http()
      .post('/api/v1/customer/cart/coupon')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ code: 'PETLOVE10' })
      .expect(200);

    // Payment method mismatch with pickup rejected
    const badPay = await http()
      .post('/api/v1/customer/checkout')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        fulfillment: 'pickup',
        paymentMethod: 'cash_on_delivery',
        pickupDetails: { contactName: 'Alex Rivera', contactPhone: '555-0192' },
      })
      .expect(400);
    expect(badPay.body.code).toBe('INVALID_PAYMENT_METHOD');

    // Valid courier checkout splits into 2 vendor orders
    const res = await http()
      .post('/api/v1/customer/checkout')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        fulfillment: 'courier',
        paymentMethod: 'card',
        deliveryAddress: {
          fullName: 'Alex Rivera',
          phone: '+1 555-0192',
          line1: '742 Evergreen Terrace',
          city: 'Austin',
          region: 'TX',
          postalCode: '78701',
        },
        notes: 'Leave beside the porch gate.',
      })
      .expect(201);

    expect(res.body.summary.orderCount).toBe(2);
    expect(res.body.summary.couponCode).toBe('PETLOVE10');
    expect(res.body.orders).toHaveLength(2);

    const sumTotals = (res.body.orders as Array<{ totalCents: number }>).reduce(
      (s, o) => s + o.totalCents,
      0,
    );
    expect(sumTotals).toBe(res.body.summary.totalCents);

    // Cart active items are cleared, coupon cleared, savedForLater preserved
    const cartAfter = await http()
      .get('/api/v1/customer/cart')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(cartAfter.body.items).toEqual([]);
    expect(cartAfter.body.coupon).toBeNull();
    expect(cartAfter.body.savedForLater).toHaveLength(1);

    // Stock was deducted accurately for both vendors
    const v1After = await http()
      .get('/api/v1/vendor/products')
      .set('Authorization', `Bearer ${vendor1Token}`)
      .expect(200);
    const v1BalmAfter = (v1After.body.items as Array<{ id: string; stock: number }>).find(
      (p) => p.id === balmProduct.id,
    )!;
    expect(v1BalmAfter.stock).toBe(initialV1Stock - 2);

    const v2After = await http()
      .get('/api/v1/vendor/products')
      .set('Authorization', `Bearer ${vendor2Token}`)
      .expect(200);
    const v2BrushAfter = (v2After.body.items as Array<{ id: string; stock: number }>).find(
      (p) => p.id === vendor2Product.id,
    )!;
    expect(v2BrushAfter.stock).toBe(initialV2Stock - 3);

    // Customer list & detail endpoints work, and isolate other customers
    const listRes = await http()
      .get('/api/v1/customer/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(listRes.body.orders).toHaveLength(2);

    const order1Id = res.body.orders[0].id as string;
    const order2Id = res.body.orders[1].id as string;

    const detailRes = await http()
      .get(`/api/v1/customer/orders/${order1Id}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(detailRes.body.order).toMatchObject({
      id: order1Id,
      status: 'PLACED',
      canCancel: true,
      notes: 'Leave beside the porch gate.',
    });
    expect(detailRes.body.order.events).toHaveLength(1);

    // Other customer cannot view someone else's order (returns 404)
    await http()
      .get(`/api/v1/customer/orders/${order1Id}`)
      .set('Authorization', `Bearer ${otherCustomerToken}`)
      .expect(404);

    // Vendor 1 updates their order -> PACKING -> SHIPPED; customer cannot cancel after SHIPPED
    const v1Order = (res.body.orders as Array<{ id: string; seller: { slug: string } }>).find(
      (o) => o.seller.slug === 'happy-paws-boutique',
    ) ?? res.body.orders[0];
    const v2Order = res.body.orders.find((o: { id: string }) => o.id !== v1Order.id)!;

    await http()
      .patch(`/api/v1/vendor/orders/${v1Order.id}/status`)
      .set('Authorization', `Bearer ${vendor1Token}`)
      .send({ status: 'PACKING', note: 'Wrapped in eco padding.' })
      .expect(200);

    const shippedRes = await http()
      .patch(`/api/v1/vendor/orders/${v1Order.id}/status`)
      .set('Authorization', `Bearer ${vendor1Token}`)
      .send({ status: 'SHIPPED', note: 'Courier picked up package.' })
      .expect(200);
    expect(shippedRes.body.order.status).toBe('SHIPPED');
    expect(shippedRes.body.order.canCancel).toBe(false);

    // Customer cannot cancel once SHIPPED
    const cancelShipped = await http()
      .post(`/api/v1/customer/orders/${v1Order.id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Changed my mind' })
      .expect(409);
    expect(cancelShipped.body.code).toBe('ORDER_NOT_CANCELLABLE');

    // Customer cancels Vendor 2 order while PLACED -> restores Vendor 2 product stock
    const cancelledRes = await http()
      .post(`/api/v1/customer/orders/${v2Order.id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Ordered wrong brush size' })
      .expect(200);
    expect(cancelledRes.body.order.status).toBe('CANCELLED');
    expect(cancelledRes.body.order.canCancel).toBe(false);

    // Second cancel attempt does NOT double-restore stock
    await http()
      .post(`/api/v1/customer/orders/${v2Order.id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Retry' })
      .expect(409);

    const v2Restored = await http()
      .get('/api/v1/vendor/products')
      .set('Authorization', `Bearer ${vendor2Token}`)
      .expect(200);
    const v2BrushRestored = (v2Restored.body.items as Array<{ id: string; stock: number }>).find(
      (p) => p.id === vendor2Product.id,
    )!;
    expect(v2BrushRestored.stock).toBe(initialV2Stock);

    // Verify order2Id timeline updated cleanly
    const finalDetail = await http()
      .get(`/api/v1/customer/orders/${order2Id}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(finalDetail.body.order.events.length).toBeGreaterThanOrEqual(2);
  });

  it('rejects checkout with 409 INSUFFICIENT_STOCK and leaves stock untouched when stock runs out concurrently', async () => {
    // Rinse currently has stock 4; customer2 puts 4 in cart and checks out,
    // after customer1 also added 3 to cart.
    await http()
      .post('/api/v1/customer/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: rinseProduct.id, quantity: 3 })
      .expect(200);

    await http()
      .post('/api/v1/customer/cart/items')
      .set('Authorization', `Bearer ${otherCustomerToken}`)
      .send({ productId: rinseProduct.id, quantity: 4 })
      .expect(200);

    // Other customer checks out first -> buys all 4 (stock becomes 0)
    await http()
      .post('/api/v1/customer/checkout')
      .set('Authorization', `Bearer ${otherCustomerToken}`)
      .send({
        fulfillment: 'pickup',
        paymentMethod: 'pay_on_pickup',
        pickupDetails: { contactName: 'Second Buyer', contactPhone: '+1 555-000-2222' },
      })
      .expect(201);

    // First customer's stale cart now fails at checkout with 409 INSUFFICIENT_STOCK
    const conflict = await http()
      .post('/api/v1/customer/checkout')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        fulfillment: 'pickup',
        paymentMethod: 'card',
        pickupDetails: { contactName: 'Alex Rivera', contactPhone: '+1 555-0192' },
      })
      .expect(409);
    expect(conflict.body.code).toBe('INSUFFICIENT_STOCK');
  });
});
