// Response shapes of the Cart & Favorites backend (Pet_Mall_Backend_2: src/cart, src/favorites).
// Money is always integer cents and always calculated by the server.

export type ApiAvailability = 'in_stock' | 'low_stock' | 'out_of_stock' | 'unavailable'

export interface ApiProductSummary {
  id: string
  name: string
  subtitle: string
  description: string
  category: string
  petType: 'all' | 'dogs' | 'cats' | 'other'
  priceCents: number
  imageUrl: string | null
  seller: { name: string, slug: string }
  availability: ApiAvailability
}

export interface PricingRules {
  currency: string
  courierFeeCents: number
  freeShippingThresholdCents: number
  packagingFeeCents: number
  taxRateBasisPoints: number
  maxQuantityPerItem: number
}

export interface ApiCartLine {
  productId: string
  quantity: number
  petId: string
  savedForLater: boolean
  maxQuantity: number
  lineTotalCents: number
  product: ApiProductSummary
  issue: { code: 'UNAVAILABLE' | 'OUT_OF_STOCK' | 'QUANTITY_EXCEEDS_STOCK', message: string } | null
}

export interface ApiCart {
  items: ApiCartLine[]
  savedForLater: ApiCartLine[]
  fulfillment: 'courier' | 'pickup'
  notes: string
  coupon: { code: string, description: string, applied: boolean, message: string | null } | null
  summary: {
    itemCount: number
    subtotalCents: number
    discountCents: number
    shippingCents: number
    packagingCents: number
    taxCents: number
    totalCents: number
    remainingForFreeShippingCents: number
    currency: string
  }
  pricing: PricingRules
  canCheckout: boolean
}

export interface ApiBatchAddResult {
  cart: ApiCart
  added: string[]
  skipped: Array<{ productId: string, code: string, message: string }>
}

export interface ApiFavorite {
  productId: string
  savedAt: string
  product: ApiProductSummary
}
