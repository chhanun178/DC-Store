// Customer storefront view types for the Cart & Favorites UI.
// Filled from the Cart/Favorites API (see app/utils/shoppingApi.ts for the mapping).

export type PetId = string

export interface CartItem {
  id: string
  name: string
  description: string
  priceCents: number
  image: string
  badges: string[]
  merchantId: string
  petId: PetId
  quantity: number
  /** Seller display name (from the API). */
  merchantName?: string
  /** Highest quantity the server allows right now; 0 when it cannot be bought. */
  maxQuantity?: number
  /** Why the line is excluded from the total (sold out, unavailable, too many). */
  issue?: string | null
}

export type CartProductInput = Omit<CartItem, 'quantity' | 'merchantName' | 'maxQuantity' | 'issue'>

export type FulfillmentId = 'courier' | 'pickup'

export interface Recommendation extends CartProductInput {
  shortDescription: string
}

export type FavoriteKind = 'product' | 'service'
export type FavoriteCategory = 'general' | 'canine' | 'feline' | 'service'
export type Availability = 'in-stock' | 'low-stock' | 'out-of-stock' | 'unavailable' | 'bookable'

export interface FavoriteItem {
  id: string
  kind: FavoriteKind
  category: FavoriteCategory
  name: string
  boutique: string
  merchantId: string
  image: string
  rating: number
  reviews: number
  priceCents: number
  detail: string
  availability: Availability
  petId: PetId
  savedOrder: number
}

export interface Boutique {
  id: string
  name: string
  image: string
  badge: string
  description: string
  rating: number
  stat: string
  location: string
  cta: string
  mode: 'alerts' | 'bookmarked'
}
