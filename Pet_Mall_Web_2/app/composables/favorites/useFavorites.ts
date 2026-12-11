import type { CartProductInput, FavoriteItem } from '~/types/storefront'

/**
 * Favorites view over /api/v1/customer/favorites (products only).
 */
export function useFavorites() {
  const { data, status, change } = useShopping()
  const items = computed(() => data.value.favorites)
  const isPrivate = computed({
    get: () => data.value.privateWishlist,
    set: (value: boolean) => { void change({ type: 'privateWishlist', value }) },
  })
  const loading = computed(() => status.value === 'loading')
  const isFavorite = (id: string) => items.value.some(item => item.id === id)
  const toggleFavorite = (item: FavoriteItem) => change({ type: 'favorite', item, saved: !isFavorite(item.id) })
  const savedCount = computed(() => items.value.length)

  const isPurchasable = (item: FavoriteItem) =>
    item.kind === 'product' && (item.availability === 'in-stock' || item.availability === 'low-stock')

  function toCartProduct(item: FavoriteItem): CartProductInput {
    return {
      id: item.id,
      name: item.name,
      description: item.detail,
      priceCents: item.priceCents,
      image: item.image,
      badges: [item.availability === 'low-stock' ? 'Low Stock' : 'In Stock'],
      merchantId: item.merchantId,
      petId: item.petId,
    }
  }

  return {
    items,
    loading,
    isPrivate,
    isFavorite,
    savedCount,
    toggleFavorite,
    isPurchasable,
    toCartProduct,
  }
}
