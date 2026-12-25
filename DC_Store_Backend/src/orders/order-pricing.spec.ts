import { describe, expect, it } from 'vitest';
import { calculateTotals, evaluateCoupon } from '../cart/cart-pricing.js';
import { allocateProportionally, splitOrderTotalsByVendor } from './order-pricing.js';

describe('allocateProportionally', () => {
  it('distributes remainder pennies cleanly so sum always equals total', () => {
    const alloc = allocateProportionally(100, [1, 1, 1]);
    expect(alloc).toEqual([34, 33, 33]);
    expect(alloc.reduce((s, x) => s + x, 0)).toBe(100);
  });

  it('returns zeros when total is zero', () => {
    expect(allocateProportionally(0, [2500, 1900])).toEqual([0, 0]);
  });
});

describe('splitOrderTotalsByVendor', () => {
  it('splits a discounted multi-vendor courier cart so vendor totals sum to grand total', () => {
    const vendorAItems = [
      {
        productId: 'p1',
        productName: 'Paw Balm',
        productSubtitle: '50g',
        imageUrl: null,
        category: 'Grooming',
        unitPriceCents: 2200,
        quantity: 1,
      },
    ];
    const vendorBItems = [
      {
        productId: 'p2',
        productName: 'Oatmeal Rinse',
        productSubtitle: '250ml',
        imageUrl: null,
        category: 'Care',
        unitPriceCents: 1850,
        quantity: 1,
      },
    ];

    const allLines = [
      { priceCents: 2200, quantity: 1 },
      { priceCents: 1850, quantity: 1 },
    ];
    const coupon = evaluateCoupon(
      {
        code: 'PETLOVE10',
        description: '10% off orders over $25',
        discountType: 'PERCENT',
        percentOff: 10,
        amountOffCents: null,
        minSubtotalCents: 2500,
        maxDiscountCents: null,
        startsAt: null,
        endsAt: null,
        isActive: true,
      },
      4050,
    );
    const discountCents = coupon.ok ? coupon.discountCents : 0;
    const grand = calculateTotals({ lines: allLines, discountCents, fulfillment: 'courier' });
    const split = splitOrderTotalsByVendor(
      [
        { vendorId: 'v-a', sellerName: 'Happy Paws Boutique', sellerSlug: 'happy-paws', lines: vendorAItems },
        { vendorId: 'v-b', sellerName: 'Velvet Paws Atelier', sellerSlug: 'velvet-paws', lines: vendorBItems },
      ],
      grand,
    );

    expect(split).toHaveLength(2);
    for (const order of split) {
      expect(order.totalCents).toBe(
        order.subtotalCents -
          order.discountCents +
          order.shippingCents +
          order.packagingCents +
          order.taxCents,
      );
    }

    expect(split.reduce((s, o) => s + o.subtotalCents, 0)).toBe(grand.subtotalCents);
    expect(split.reduce((s, o) => s + o.discountCents, 0)).toBe(grand.discountCents);
    expect(split.reduce((s, o) => s + o.shippingCents, 0)).toBe(grand.shippingCents);
    expect(split.reduce((s, o) => s + o.packagingCents, 0)).toBe(grand.packagingCents);
    expect(split.reduce((s, o) => s + o.taxCents, 0)).toBe(grand.taxCents);
    expect(split.reduce((s, o) => s + o.totalCents, 0)).toBe(grand.totalCents);
  });
});
