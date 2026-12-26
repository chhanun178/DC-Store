import { io, type Socket } from 'socket.io-client'
import { useAuth } from '~/composables/auth/useAuth'
import type { ChatMessage } from '~/types/messages'

export interface OrderNotificationPayload {
  id: string
  kind: 'order'
  notificationId: string
  orderId: string
  customerOrderId: string
  orderNumber: string
  orderStatus: string
  eventType:
    | 'order_placed'
    | 'order_packed'
    | 'order_ready_for_pickup'
    | 'order_shipped'
    | 'order_delivered'
    | 'order_cancelled'
  sender: string
  title: string
  preview: string
  createdAt: string
  unread: boolean
}

export interface OrderUpdatedPayload {
  orderId: string
  orderNumber: string
  status: string
  updatedAt: string
}

export interface SocketEvents {
  'message:new': { conversationId: string, message: ChatMessage }
  'conversation:read': { conversationId: string, readAt: string, byMe: boolean }
  typing: { conversationId: string }
  presence: { conversationId: string, online: boolean, lastSeenAt: string | null }
  'order:notification': OrderNotificationPayload
  'order:updated': OrderUpdatedPayload
  'notification:read': { notificationId: string | null, all?: boolean, readAt: string }
}

type Handler<E extends keyof SocketEvents> = (payload: SocketEvents[E]) => void

let socket: Socket | null = null
let users = 0
let refreshing = false
let pageListeners = false

// Close the socket the moment the page is hidden for good (tab closed, navigated
// away, or frozen in the back/forward cache) so others see "offline" quickly;
// reconnect if the page is restored.
function onPageHide() {
  socket?.disconnect()
}
function onPageShow(event: PageTransitionEvent) {
  if (event.persisted && socket && !socket.connected) socket.connect()
}

/**
 * One shared Socket.IO connection to `/messages` for the whole app. Components
 * call `useMessagesSocket()` during setup; the connection opens while at least
 * one is mounted and the user can message, and closes after the last unmounts
 * or on sign-out. Expired tokens are refreshed and the socket reconnects.
 */
export function useMessagesSocket() {
  const connected = useState<boolean>('pm_socket_connected', () => false)
  const { accessToken, user, refreshSession } = useAuth()
  const apiBase = (useRuntimeConfig().public.apiBase as string) || 'http://localhost:4000'

  const canMessage = computed(
    () => Boolean(accessToken.value) && (user.value?.role === 'CUSTOMER' || user.value?.role === 'VENDOR'),
  )

  async function reconnectWithFreshToken() {
    if (refreshing || !socket) return
    refreshing = true
    try {
      const session = await refreshSession()
      if (session && socket && !socket.connected) socket.connect()
    } finally {
      refreshing = false
    }
  }

  function open() {
    if (socket || !canMessage.value) return
    if (!pageListeners) {
      window.addEventListener('pagehide', onPageHide)
      window.addEventListener('pageshow', onPageShow)
      pageListeners = true
    }
    socket = io(`${apiBase}/messages`, {
      // Called on every (re)connect, so a refreshed token is always used.
      auth: (cb) => cb({ token: accessToken.value }),
      transports: ['websocket', 'polling'],
      reconnectionDelay: 1_000,
      reconnectionDelayMax: 10_000,
    })
    socket.on('connect', () => { connected.value = true })
    socket.on('disconnect', (reason) => {
      connected.value = false
      // Server closed us (token expired): refresh and come back.
      if (reason === 'io server disconnect') void reconnectWithFreshToken()
    })
    socket.on('connect_error', (error) => {
      connected.value = false
      if (error.message === 'unauthorized') void reconnectWithFreshToken()
    })
  }

  function close() {
    socket?.removeAllListeners()
    socket?.disconnect()
    socket = null
    connected.value = false
  }

  function on<E extends keyof SocketEvents>(event: E, handler: Handler<E>) {
    // Listeners are attached lazily so they survive the socket being created later.
    const attach = () => socket?.on(event as string, handler as (...args: unknown[]) => void)
    const detach = () => socket?.off(event as string, handler as (...args: unknown[]) => void)
    attach()
    const stop = watch(() => connected.value, () => { detach(); attach() })
    return () => {
      stop()
      detach()
    }
  }

  function emitTyping(conversationId: string) {
    if (socket?.connected) socket.emit('typing', { conversationId })
  }

  if (import.meta.client) {
    onMounted(() => {
      users += 1
      open()
    })
    onBeforeUnmount(() => {
      users -= 1
      if (users <= 0) close()
    })
    watch(canMessage, (ok) => {
      if (ok && users > 0) open()
      else if (!ok) close()
    })
  }

  return { connected: readonly(connected), on, emitTyping }
}
