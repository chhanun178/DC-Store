import type { ApiAvailability, ApiCartLine, ApiFavorite } from '~/types/shopping-api'
import type { Availability, CartItem, FavoriteCategory, FavoriteItem } from '~/types/storefront'

export const CART_API = '/api/v1/customer/cart'
export const FAVORITES_API = '/api/v1/customer/favorites'
export const PRICING_API = '/api/v1/shopping/pricing'

const availability: Record<ApiAvailability, Availability> = {
  in_stock: 'in-stock',
  low_stock: 'low-stock',
  out_of_stock: 'out-of-stock',
  unavailable: 'unavailable',
}

const badge: Record<ApiAvailability, string> = {
  in_stock: 'In Stock',
  low_stock: 'Low Stock',
  out_of_stock: 'Out of Stock',
  unavailable: 'Unavailable',
}

export function toCartItem(line: ApiCartLine): CartItem {
  const { product } = line
  return {
    id: line.productId,
    name: product.name,
    description: product.subtitle || product.description,
    priceCents: product.priceCents,
    image: product.imageUrl ?? '',
    badges: [badge[product.availability]],
    merchantId: product.seller.slug || product.seller.name,
    merchantName: product.seller.name,
    petId: line.petId,
    quantity: line.quantity,
    maxQuantity: line.maxQuantity,
    issue: line.issue?.message ?? null,
  }
}

function categoryOf(petType: ApiFavorite['product']['petType']): FavoriteCategory {
  if (petType === 'dogs') return 'canine'
  if (petType === 'cats') return 'feline'
  return 'general'
}

export function toFavoriteItem(favorite: ApiFavorite): FavoriteItem {
  const { product } = favorite
  return {
    id: favorite.productId,
    kind: 'product',
    category: categoryOf(product.petType),
    name: product.name,
    boutique: product.seller.name,
    merchantId: product.seller.slug || product.seller.name,
    image: product.imageUrl ?? '',
    // Ratings and reviews do not exist in the backend yet; the card hides them at 0.
    rating: 0,
    reviews: 0,
    priceCents: product.priceCents,
    detail: product.subtitle || product.category,
    availability: availability[product.availability],
    petId: 'unassigned',
    savedOrder: Date.parse(favorite.savedAt) || 0,
  }
}

/** The server's error message (Nest: `{ message, code }`), or a fallback. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const data = (error as { data?: { message?: unknown } })?.data
  const message = data?.message
  if (typeof message === 'string' && message) return message
  if (Array.isArray(message) && typeof message[0] === 'string') return message[0]
  return fallback
}
