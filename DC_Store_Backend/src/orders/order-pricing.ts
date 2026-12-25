import type { CartTotals } from '../cart/cart-pricing.js';

export interface VendorSplitInputLine {
  productId: string;
  productName: string;
  productSubtitle: string;
  imageUrl: string | null;
  category: string;
  unitPriceCents: number;
  quantity: number;
}

export interface VendorSplitInputGroup {
  vendorId: string;
  sellerName: string;
  sellerSlug: string;
  lines: VendorSplitInputLine[];
}

export interface VendorSplitAllocatedOrder {
  vendorId: string;
  sellerName: string;
  sellerSlug: string;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  packagingCents: number;
  taxCents: number;
  totalCents: number;
  items: Array<VendorSplitInputLine & { lineTotalCents: number }>;
}

/**
 * Distributes an integer cent amount proportionally across positive weights
 * using Hamilton (largest remainder) apportionment so the sum of allocations
 * always equals `totalCents` to the exact penny.
 */
export function allocateProportionally(totalCents: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  if (totalCents === 0) return weights.map(() => 0);

  const sumWeights = weights.reduce((sum, w) => sum + Math.max(0, w), 0);
  if (sumWeights <= 0) {
    // Edge case: all weights are 0 -> assign whole amount to the first bucket
    return weights.map((_, i) => (i === 0 ? totalCents : 0));
  }

  const exacts = weights.map((w, index) => {
    const safeWeight = Math.max(0, w);
    const numerator = totalCents * safeWeight;
    const base = Math.floor(numerator / sumWeights);
    const remainder = numerator % sumWeights;
    return { index, base, remainder, weight: safeWeight };
  });

  let remaining = totalCents - exacts.reduce((sum, entry) => sum + entry.base, 0);
  const byRemainder = [...exacts].sort((a, b) => {
    if (b.remainder !== a.remainder) return b.remainder - a.remainder;
    if (b.weight !== a.weight) return b.weight - a.weight;
    return a.index - b.index;
  });

  for (const entry of byRemainder) {
    if (remaining <= 0) break;
    exacts[entry.index].base += 1;
    remaining -= 1;
  }

  return exacts.map((entry) => entry.base);
}

/**
 * Splits a multi-vendor checkout breakdown into per-vendor order totals such that
 * every vendor order satisfies `subtotal - discount + shipping + packaging + tax === total`
 * and the sum across all vendor orders matches `grandTotals` identically.
 */
export function splitOrderTotalsByVendor(
  groups: VendorSplitInputGroup[],
  grandTotals: CartTotals,
): VendorSplitAllocatedOrder[] {
  if (groups.length === 0) return [];

  const subtotals = groups.map((group) =>
    group.lines.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0),
  );

  const discounts = allocateProportionally(grandTotals.discountCents, subtotals);
  const shippings = allocateProportionally(grandTotals.shippingCents, subtotals);
  const packagings = allocateProportionally(grandTotals.packagingCents, subtotals);
  const taxableBases = subtotals.map((sub, i) => Math.max(0, sub - discounts[i]));
  const taxes = allocateProportionally(grandTotals.taxCents, taxableBases);

  return groups.map((group, i) => {
    const subtotalCents = subtotals[i];
    const discountCents = discounts[i];
    const shippingCents = shippings[i];
    const packagingCents = packagings[i];
    const taxCents = taxes[i];
    const totalCents =
      subtotalCents - discountCents + shippingCents + packagingCents + taxCents;

    return {
      vendorId: group.vendorId,
      sellerName: group.sellerName,
      sellerSlug: group.sellerSlug,
      subtotalCents,
      discountCents,
      shippingCents,
      packagingCents,
      taxCents,
      totalCents,
      items: group.lines.map((line) => ({
        ...line,
        lineTotalCents: line.unitPriceCents * line.quantity,
      })),
    };
  });
}
