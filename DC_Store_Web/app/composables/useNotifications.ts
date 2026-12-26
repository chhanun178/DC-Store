import { useAuth } from '~/composables/auth/useAuth'
import { useMessagesSocket, type OrderNotificationPayload } from '~/composables/chat/useMessagesSocket'

export interface NotificationItem {
  id: string
  kind: 'message' | 'order'
  conversationId?: string
  notificationId?: string
  orderId?: string
  customerOrderId?: string
  orderNumber?: string
  orderStatus?: string
  eventType?:
    | 'order_placed'
    | 'order_packed'
    | 'order_ready_for_pickup'
    | 'order_shipped'
    | 'order_delivered'
    | 'order_cancelled'
  sender: string
  title?: string
  preview: string
  createdAt: string
  unread: boolean
}

interface UnreadSummary {
  unread: number
  messages: number
  orders: number
}

const POLL_MS = 60_000
let pollTimer: ReturnType<typeof setInterval> | null = null
let subscribers = 0
let toastTimer: ReturnType<typeof setTimeout> | null = null

export function useNotifications() {
  const totalUnread = useState<number>('pm_total_unread_notifications', () => 0)
  const unreadMessages = useState<number>('pm_unread_message_notifications', () => 0)
  const unreadOrders = useState<number>('pm_unread_order_notifications', () => 0)
  const liveBanner = useState<OrderNotificationPayload | null>('pm_live_order_banner', () => null)

  const { isAuthenticated, user, authorizedFetch } = useAuth()
  const socket = useMessagesSocket()

  const canReceive = computed(
    () =>
      isAuthenticated.value &&
      (user.value?.role === 'CUSTOMER' || user.value?.role === 'VENDOR'),
  )

  async function refreshNotificationsCount() {
    if (!canReceive.value) {
      totalUnread.value = 0
      unreadMessages.value = 0
      unreadOrders.value = 0
      return
    }
    if (import.meta.client && document.visibilityState === 'hidden') return
    try {
      const ownerId = user.value?.id
      const summary = await authorizedFetch<UnreadSummary>(
        '/api/v1/notifications/unread-count',
      )
      if (user.value?.id === ownerId) {
        totalUnread.value = summary.unread
        unreadMessages.value = summary.messages
        unreadOrders.value = summary.orders
      }
    } catch {
      // Keep last known counts
    }
  }

  function dismissLiveBanner() {
    liveBanner.value = null
    if (toastTimer) {
      clearTimeout(toastTimer)
      toastTimer = null
    }
  }

  function showLiveBanner(payload: OrderNotificationPayload) {
    liveBanner.value = payload
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
      if (liveBanner.value?.id === payload.id) {
        liveBanner.value = null
      }
    }, 7000)
  }

  if (import.meta.client) {
    onMounted(() => {
      subscribers += 1
      void refreshNotificationsCount()
      if (!pollTimer) {
        pollTimer = setInterval(() => void refreshNotificationsCount(), POLL_MS)
      }
    })
    onBeforeUnmount(() => {
      subscribers -= 1
      if (subscribers <= 0 && pollTimer) {
        clearInterval(pollTimer)
        pollTimer = null
      }
    })
    watch(
      () => user.value?.id,
      () => {
        totalUnread.value = 0
        unreadMessages.value = 0
        unreadOrders.value = 0
        dismissLiveBanner()
        void refreshNotificationsCount()
      },
    )

    const offs = [
      socket.on('message:new', ({ message }) => {
        if (!message.fromMe) void refreshNotificationsCount()
      }),
      socket.on('conversation:read', ({ byMe }) => {
        if (byMe) void refreshNotificationsCount()
      }),
      socket.on('order:notification', (payload) => {
        showLiveBanner(payload)
        void refreshNotificationsCount()
      }),
      socket.on('notification:read', () => {
        void refreshNotificationsCount()
      }),
    ]
    onBeforeUnmount(() => offs.forEach((off) => off()))
  }

  return {
    totalUnread: readonly(totalUnread),
    unreadMessages: readonly(unreadMessages),
    unreadOrders: readonly(unreadOrders),
    liveBanner: readonly(liveBanner),
    dismissLiveBanner,
    refreshNotificationsCount,
  }
}
