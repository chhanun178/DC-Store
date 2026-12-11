import { useAuth } from '~/composables/auth/useAuth'
import { applyShoppingChange, emptyShopping, type ShoppingChange, type ShoppingData } from '~/utils/shopping'
import type { ApiBatchAddResult, ApiCart, ApiFavorite, PricingRules } from '~/types/shopping-api'
import { apiErrorMessage, CART_API, FAVORITES_API, PRICING_API, toCartItem, toFavoriteItem } from '~/utils/shoppingApi'

// Account blob: since the Cart & Favorites APIs, it only holds followed boutiques
// and the wishlist privacy flag. Cart and favorites live in their own
// server-authoritative endpoints (Pet_Mall_Backend_2 src/cart, src/favorites).
const path = '/api/v1/customer/shopping'
const pendingKey = 'pm.pendingShopping'
const serverChanges: ReadonlySet<ShoppingChange['type']> = new Set([
  'add', 'quantity', 'pet', 'remove', 'later', 'restore', 'favorite', 'fulfillment', 'coupon', 'notes',
])
interface Snapshot { revision: number; data: ShoppingData | null }
interface Pending { token: string; change: ShoppingChange; returnTo: string }
type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'
let queue = Promise.resolve()

export function useShopping() {
  const { user, authorizedFetch } = useAuth()
  const apiBase = useRuntimeConfig().public.apiBase as string
  const route = useRoute()
  const router = useRouter()
  const owner = computed(() => user.value?.role === 'CUSTOMER' ? user.value.id : null)
  const snapshot = useState<Snapshot & { owner: string | null }>('shopping', () => ({ owner: null, revision: 0, data: null }))
  const cartState = useState<{ owner: string | null; value: ApiCart | null }>('shopping-cart', () => ({ owner: null, value: null }))
  const favoritesState = useState<{ owner: string | null; items: ApiFavorite[] | null }>('shopping-favorites', () => ({ owner: null, items: null }))
  const publicPricing = useState<PricingRules | null>('shopping-pricing', () => null)
  const status = useState<LoadStatus>('shopping-status', () => 'idle')
  const notice = useState('shopping-notice', () => '')

  /** The signed-in customer's server cart (null for guests or while loading). */
  const cart = computed(() => owner.value && cartState.value.owner === owner.value ? cartState.value.value : null)
  const favorites = computed(() => owner.value && favoritesState.value.owner === owner.value ? favoritesState.value.items ?? [] : [])
  const pricing = computed(() => cart.value?.pricing ?? publicPricing.value)

  const data = computed<ShoppingData>(() => {
    const saved = owner.value && snapshot.value.owner === owner.value
      ? snapshot.value.data ?? emptyShopping()
      : emptyShopping()
    return {
      ...saved,
      items: cart.value?.items.map(toCartItem) ?? [],
      savedForLater: cart.value?.savedForLater.map(toCartItem) ?? [],
      favorites: favorites.value.map(toFavoriteItem),
      fulfillment: cart.value?.fulfillment ?? 'courier',
      coupon: cart.value?.coupon?.code ?? '',
      notes: cart.value?.notes ?? '',
    }
  })

  async function loadPricing() {
    if (publicPricing.value) return
    try {
      publicPricing.value = await $fetch<PricingRules>(PRICING_API, { baseURL: apiBase, retry: 0 })
    } catch {
      // Pricing only labels the UI; the signed-in cart carries its own copy.
    }
  }

  async function load() {
    const id = owner.value
    snapshot.value = { owner: null, revision: 0, data: null }
    cartState.value = { owner: null, value: null }
    favoritesState.value = { owner: null, items: null }
    void loadPricing()
    if (!id) {
      status.value = 'idle'
      return
    }
    status.value = 'loading'
    const [blob, cartResult, favoritesResult] = await Promise.allSettled([
      authorizedFetch<Snapshot>(path),
      authorizedFetch<ApiCart>(CART_API),
      authorizedFetch<{ items: ApiFavorite[] }>(FAVORITES_API),
    ])
    if (owner.value !== id) return
    if (blob.status === 'fulfilled' && snapshot.value.revision <= blob.value.revision) {
      snapshot.value = { ...blob.value, owner: id }
    }
    if (cartResult.status === 'fulfilled') cartState.value = { owner: id, value: cartResult.value }
    if (favoritesResult.status === 'fulfilled') favoritesState.value = { owner: id, items: favoritesResult.value.items }
    const failed = [blob, cartResult, favoritesResult].some(result => result.status === 'rejected')
    status.value = failed ? 'error' : 'ready'
    if (failed) notice.value = 'Your saved shopping details could not load. Refresh to try again.'
  }

  async function refreshCart(id: string) {
    try {
      const latest = await authorizedFetch<ApiCart>(CART_API)
      if (owner.value === id) cartState.value = { owner: id, value: latest }
    } catch {
      // Keep the last known cart; the next action or reload will resync.
    }
  }

  async function refreshFavorites(id: string) {
    const latest = await authorizedFetch<{ items: ApiFavorite[] }>(FAVORITES_API)
    if (owner.value === id) favoritesState.value = { owner: id, items: latest.items }
  }

  function cartRequest(method: 'POST' | 'PATCH' | 'DELETE', suffix = '', body?: Record<string, unknown>) {
    return authorizedFetch<ApiCart>(`${CART_API}${suffix}`, { method, retry: 0, ...(body ? { body } : {}) })
  }

  const item = (id: string) => `/items/${encodeURIComponent(id)}`

  async function saveToServer(change: ShoppingChange, id: string) {
    if (owner.value !== id) return false
    if (change.type === 'favorite') {
      await authorizedFetch(`${FAVORITES_API}/${encodeURIComponent(change.item.id)}`, {
        method: change.saved ? 'PUT' : 'DELETE',
        retry: 0,
      })
      await refreshFavorites(id)
      if (owner.value === id) notice.value = change.saved ? 'Saved to your favorites.' : 'Removed from your favorites.'
      return true
    }

    let next: ApiCart
    let message = 'Changes saved to your account.'
    switch (change.type) {
      case 'add': {
        if (change.products.length === 1) {
          next = await cartRequest('POST', '/items', { productId: change.products[0]!.id })
          message = 'Added to your cart.'
        } else {
          const result = await authorizedFetch<ApiBatchAddResult>(`${CART_API}/items/batch`, {
            method: 'POST',
            retry: 0,
            body: { items: change.products.map(product => ({ productId: product.id })) },
          })
          next = result.cart
          message = result.skipped.length
            ? `Added ${result.added.length} item${result.added.length === 1 ? '' : 's'}; ${result.skipped.length} could not be added.`
            : `Added ${result.added.length} item${result.added.length === 1 ? '' : 's'} to your cart.`
        }
        break
      }
      case 'quantity': next = await cartRequest('PATCH', item(change.id), { quantity: change.quantity }); break
      case 'pet': next = await cartRequest('PATCH', item(change.id), { petId: change.petId }); break
      case 'later': next = await cartRequest('PATCH', item(change.id), { savedForLater: true }); break
      case 'restore': next = await cartRequest('PATCH', item(change.id), { savedForLater: false }); break
      case 'remove': next = await cartRequest('DELETE', item(change.id)); break
      case 'fulfillment': next = await cartRequest('PATCH', '', { fulfillment: change.value }); break
      case 'notes': next = await cartRequest('PATCH', '', { notes: change.value }); break
      case 'coupon':
        next = change.value
          ? await cartRequest('POST', '/coupon', { code: change.value })
          : await cartRequest('DELETE', '/coupon')
        break
      default:
        return false
    }
    if (owner.value === id) {
      cartState.value = { owner: id, value: next }
      notice.value = message
    }
    return true
  }

  async function save(change: ShoppingChange, id: string) {
    if (serverChanges.has(change.type)) return saveToServer(change, id)
    for (let attempt = 0; attempt < 3; attempt++) {
      if (owner.value !== id) return false
      const latest = await authorizedFetch<Snapshot>(path)
      if (owner.value !== id) return false
      const updated = latest.data ?? emptyShopping()
      applyShoppingChange(updated, change)
      try {
        const result = await authorizedFetch<Snapshot>(path, { method: 'PUT', retry: 0, body: { revision: latest.revision, data: updated } })
        if (owner.value === id) {
          snapshot.value = { ...result, owner: id }
          notice.value = 'Changes saved to your account.'
        }
        return true
      } catch (err) {
        if ((err as { status?: number }).status !== 409 || attempt === 2) throw err
      }
    }
    return false
  }

  function commit(change: ShoppingChange) {
    const id = owner.value
    if (!id) return Promise.resolve(false)
    const task = queue.then(() => save(change, id)).catch(async (err) => {
      if (owner.value === id) {
        notice.value = apiErrorMessage(err, 'Could not save your change. Please try again.')
        // The server may have changed (stock, price): show its current cart.
        if (serverChanges.has(change.type) && change.type !== 'favorite') await refreshCart(id)
      }
      return false
    })
    queue = task.then(() => {})
    return task
  }

  function change(action: ShoppingChange) {
    if (owner.value) return commit(action)
    if (user.value) {
      notice.value = 'Use a customer account to save shopping changes.'
      return
    }
    const token = crypto.randomUUID()
    const returnTo = route.fullPath
    const pending: Pending = { token, returnTo, change: action }
    sessionStorage.setItem(pendingKey, JSON.stringify(pending))
    const redirect = router.resolve({ path: route.path, query: { ...route.query, resume: token }, hash: route.hash }).fullPath
    void router.push({ path: '/auth/register', query: { redirect } })
    return Promise.resolve(false)
  }

  /** Applies a coupon and reports the server's verdict (used by the order summary form). */
  function applyCoupon(code: string): Promise<{ ok: boolean; message: string }> {
    const id = owner.value
    if (!id) {
      void change({ type: 'coupon', value: code })
      return Promise.resolve({ ok: false, message: 'Sign in to use a coupon.' })
    }
    const task = queue.then(async () => {
      try {
        const next = await cartRequest('POST', '/coupon', { code })
        if (owner.value === id) cartState.value = { owner: id, value: next }
        const applied = next.coupon
        return { ok: true, message: `${applied?.code ?? code} applied${applied?.description ? `: ${applied.description}` : ''}.` }
      } catch (err) {
        return { ok: false, message: apiErrorMessage(err, 'Coupon was not applied.') }
      }
    })
    queue = task.then(() => {})
    return task
  }

  async function resume() {
    const token = route.query.resume
    if (!owner.value || typeof token !== 'string') return
    const raw = sessionStorage.getItem(pendingKey)
    if (!raw) return
    const pending = JSON.parse(raw) as Pending
    if (token !== pending.token) return
    sessionStorage.removeItem(pendingKey)
    await router.replace(safeRedirectPath(pending.returnTo))
    await commit(pending.change)
  }
  return { data, cart, favorites, pricing, status, owner, notice, load, change, applyCoupon, resume }
}
