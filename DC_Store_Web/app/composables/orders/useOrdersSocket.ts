import { io, type Socket } from 'socket.io-client'
import { useAuth } from '~/composables/auth/useAuth'
import type { CheckoutOrderStatus } from '~/types/orders-api'

export interface OrderRealtimeEvent {
  orderId: string
  orderNumber: string
  status: CheckoutOrderStatus
  updatedAt: string
}

type OrderListener = (payload: OrderRealtimeEvent) => void

let orderSocket: Socket | null = null
let activeConsumers = 0
let refreshing = false

export function useOrdersSocket() {
  const connected = useState<boolean>('pm_orders_socket_connected', () => false)
  const { accessToken, user, refreshSession } = useAuth()
  const apiBase = (useRuntimeConfig().public.apiBase as string) || 'http://localhost:4000'

  const canSubscribe = computed(
    () =>
      Boolean(accessToken.value) &&
      (user.value?.role === 'CUSTOMER' || user.value?.role === 'VENDOR'),
  )

  async function reconnectWithFreshToken() {
    if (refreshing || !orderSocket) return
    refreshing = true
    try {
      const ok = await refreshSession()
      if (ok && accessToken.value && orderSocket) {
        orderSocket.auth = { token: accessToken.value }
        orderSocket.connect()
      }
    } finally {
      refreshing = false
    }
  }

  function connect() {
    if (import.meta.server || !canSubscribe.value) return
    if (orderSocket) {
      if (!orderSocket.connected && accessToken.value) {
        orderSocket.auth = { token: accessToken.value }
        orderSocket.connect()
      }
      return
    }

    orderSocket = io(`${apiBase}/orders`, {
      auth: { token: accessToken.value },
      withCredentials: true,
      reconnectionAttempts: 6,
      reconnectionDelay: 1500,
    })

    orderSocket.on('connect', () => {
      connected.value = true
    })
    orderSocket.on('disconnect', () => {
      connected.value = false
    })
    orderSocket.on('connect_error', (err) => {
      connected.value = false
      if (err.message === 'unauthorized') {
        void reconnectWithFreshToken()
      }
    })
  }

  function disconnect() {
    if (!orderSocket) return
    orderSocket.disconnect()
    orderSocket = null
    connected.value = false
  }

  function onUpdate(handler: OrderListener) {
    connect()
    orderSocket?.on('order:created', handler)
    orderSocket?.on('order:status', handler)
    return () => {
      orderSocket?.off('order:created', handler)
      orderSocket?.off('order:status', handler)
    }
  }

  onMounted(() => {
    activeConsumers += 1
    if (canSubscribe.value) connect()
  })

  onBeforeUnmount(() => {
    activeConsumers = Math.max(0, activeConsumers - 1)
    if (activeConsumers === 0) disconnect()
  })

  watch(canSubscribe, (allowed) => {
    if (allowed && activeConsumers > 0) connect()
    else if (!allowed) disconnect()
  })

  return {
    connected: readonly(connected),
    onUpdate,
  }
}
