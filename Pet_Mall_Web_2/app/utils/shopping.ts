import type { CartItem, CartProductInput, FavoriteItem, FulfillmentId, PetId } from '~/types/storefront'

export interface ShoppingData {
  items: CartItem[]
  savedForLater: CartItem[]
  favorites: FavoriteItem[]
  followed: string[]
  fulfillment: FulfillmentId
  coupon: string
  notes: string
  privateWishlist: boolean
}

export type ShoppingChange =
  | { type: 'add'; products: CartProductInput[] }
  | { type: 'quantity'; id: string; quantity: number }
  | { type: 'pet'; id: string; petId: PetId }
  | { type: 'remove' | 'later' | 'restore'; id: string }
  | { type: 'favorite'; item: FavoriteItem; saved: boolean }
  | { type: 'follow'; id: string; followed: boolean }
  | { type: 'fulfillment'; value: FulfillmentId }
  | { type: 'coupon' | 'notes'; value: string }
  | { type: 'privateWishlist'; value: boolean }

export function emptyShopping(): ShoppingData {
  return { items: [], savedForLater: [], favorites: [], followed: [], fulfillment: 'courier', coupon: '', notes: '', privateWishlist: true }
}

export function applyShoppingChange(data: ShoppingData, change: ShoppingChange) {
  function add(product: CartProductInput, quantity: number) {
    const current = data.items.find(item => item.id === product.id)
    if (current) current.quantity = Math.min(10, current.quantity + quantity)
    else data.items.push({ ...product, quantity })
  }
  switch (change.type) {
    case 'add':
      for (const product of change.products) add(product, 1)
      break
    case 'quantity':
    case 'pet': {
      const item = data.items.find(entry => entry.id === change.id)
      if (!item) return
      if (change.type === 'pet') item.petId = change.petId
      else item.quantity = Math.min(10, Math.max(1, change.quantity))
      break
    }
    case 'later':
    case 'remove': {
      const item = data.items.find(entry => entry.id === change.id)
      if (!item) return
      data.items = data.items.filter(entry => entry.id !== change.id)
      if (change.type === 'later') data.savedForLater = [...data.savedForLater.filter(entry => entry.id !== change.id), item]
      break
    }
    case 'restore': {
      const item = data.savedForLater.find(entry => entry.id === change.id)
      if (item) add(item, item.quantity)
      data.savedForLater = data.savedForLater.filter(entry => entry.id !== change.id)
      break
    }
    case 'favorite':
      data.favorites = data.favorites.filter(item => item.id !== change.item.id)
      if (change.saved) data.favorites.unshift(change.item)
      break
    case 'follow':
      data.followed = data.followed.filter(id => id !== change.id)
      if (change.followed) data.followed.push(change.id)
      break
    case 'notes': data.notes = change.value; break
    case 'coupon': data.coupon = change.value; break
    case 'fulfillment': data.fulfillment = change.value; break
    case 'privateWishlist': data.privateWishlist = change.value; break
  }
}
