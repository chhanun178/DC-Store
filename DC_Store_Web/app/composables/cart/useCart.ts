import type { CartProductInput, FulfillmentId } from '~/types/storefront'

export const formatMoney = (cents: number) =>
  `$${(Math.max(0, cents) / 100).toFixed(2)}`

export function useStorefrontToast() {
  const message = useState('storefront_toast_message', () => '')
  function showToast(text: string) {
    message.value = text
    setTimeout(() => {
      if (message.value === text) message.value = ''
    }, 3000)
  }
  return { toastMessage: message, showToast }
}

/**
 * Cart view over the server cart (GET/POST/PATCH/DELETE /api/v1/customer/cart).
 * Every amount here comes from the server's `summary`; nothing is priced in the browser.
 */
export function useCart() {
  const { data, cart, pricing, status, load, change, applyCoupon: applyServerCoupon } = useShopping()
  const canCheckout = computed(() => Boolean(cart.value?.canCheckout))
  const notes = computed(() => data.value.notes)
  const items = computed(() => data.value.items)
  const savedForLater = computed(() => data.value.savedForLater)
  const fulfillment = computed({
    get: () => data.value.fulfillment,
    set: (value: FulfillmentId) => { if (value !== data.value.fulfillment) void change({ type: 'fulfillment', value }) },
  })
  const appliedCoupon = computed(() => cart.value?.coupon?.code ?? '')
  /** Why a saved coupon is not discounting right now (e.g. minimum spend), if so. */
  const couponMessage = computed(() => cart.value?.coupon && !cart.value.coupon.applied ? cart.value.coupon.message : null)
  const loading = computed(() => status.value === 'loading')

  const summary = computed(() => cart.value?.summary)
  const freeDeliveryThresholdCents = computed(() => pricing.value?.freeShippingThresholdCents ?? 0)
  // null until the server's pricing rules have loaded (never show a made-up fee).
  const courierFeeCents = computed(() => pricing.value?.courierFeeCents ?? null)
  const taxRatePercent = computed(() => pricing.value ? pricing.value.taxRateBasisPoints / 100 : null)

  const itemCount = computed(() => summary.value?.itemCount ?? 0)
  const subtotalCents = computed(() => summary.value?.subtotalCents ?? 0)
  const remainingForFreeDeliveryCents = computed(() => summary.value?.remainingForFreeShippingCents ?? freeDeliveryThresholdCents.value)
  const freeDeliveryProgress = computed(() => freeDeliveryThresholdCents.value
    ? Math.min(100, Math.round((subtotalCents.value / freeDeliveryThresholdCents.value) * 100))
    : 0)
  const shippingCents = computed(() => summary.value?.shippingCents ?? 0)
  const packagingCents = computed(() => summary.value?.packagingCents ?? 0)
  const discountCents = computed(() => summary.value?.discountCents ?? 0)
  const taxCents = computed(() => summary.value?.taxCents ?? 0)
  const totalCents = computed(() => summary.value?.totalCents ?? 0)

  const setQuantity = (id: string, quantity: number) => change({ type: 'quantity', id, quantity })
  const remove = (id: string) => change({ type: 'remove', id })
  const saveForLater = (id: string) => change({ type: 'later', id })
  const moveSavedToCart = (id: string) => change({ type: 'restore', id })
  const add = (product: CartProductInput) => change({ type: 'add', products: [product] })
  const addMany = (products: CartProductInput[]) => change({ type: 'add', products })

  async function applyCoupon(code: string) {
    const normalized = code.trim().toUpperCase()
    if (!normalized) return { ok: false, message: 'Enter a coupon code.' }
    return applyServerCoupon(normalized)
  }

  function removeCoupon() {
    void change({ type: 'coupon', value: '' })
  }

  return {
    items,
    savedForLater,
    fulfillment,
    notes,
    canCheckout,
    appliedCoupon,
    reload: load,
    couponMessage,
    loading,
    freeDeliveryThresholdCents,
    courierFeeCents,
    taxRatePercent,
    itemCount,
    subtotalCents,
    remainingForFreeDeliveryCents,
    freeDeliveryProgress,
    shippingCents,
    packagingCents,
    discountCents,
    taxCents,
    totalCents,
    setQuantity,
    remove,
    saveForLater,
    moveSavedToCart,
    add,
    addMany,
    applyCoupon,
    removeCoupon,
  }
}
