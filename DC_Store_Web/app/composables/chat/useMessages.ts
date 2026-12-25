import { useAuth } from '~/composables/auth/useAuth'
import { useMessagesSocket } from '~/composables/chat/useMessagesSocket'
import type { ChatMessage, Conversation, MessagePage } from '~/types/messages'

const base = '/api/v1/messages'
const UNREAD_POLL_MS = 60_000

/** Thin client for the messaging API. All calls carry the access token. */
export function useMessagesApi() {
  const { authorizedFetch } = useAuth()

  return {
    listConversations: () =>
      authorizedFetch<Conversation[]>(`${base}/conversations`),

    startConversation: (productId: string, body?: string) =>
      authorizedFetch<Conversation>(`${base}/conversations`, {
        method: 'POST',
        body: body ? { productId, body } : { productId },
      }),

    listMessages: (conversationId: string, query: { after?: string, before?: string, limit?: number } = {}) =>
      authorizedFetch<MessagePage>(
        `${base}/conversations/${encodeURIComponent(conversationId)}/messages`,
        { query },
      ),

    sendMessage: (conversationId: string, body: string) =>
      authorizedFetch<ChatMessage>(
        `${base}/conversations/${encodeURIComponent(conversationId)}/messages`,
        { method: 'POST', body: { body } },
      ),

    markRead: (conversationId: string) =>
      authorizedFetch<{ readAt: string }>(
        `${base}/conversations/${encodeURIComponent(conversationId)}/read`,
        { method: 'POST' },
      ),

    unreadCount: () => authorizedFetch<{ unread: number }>(`${base}/unread-count`),
  }
}

/** Extracts a user-facing message from an API error. */
export function messageApiError(error: unknown, fallback: string): string {
  const data = (error as { data?: { message?: string | string[] } })?.data
  const raw = data?.message
  if (Array.isArray(raw)) return raw[0] || fallback
  return raw || fallback
}

let unreadTimer: ReturnType<typeof setInterval> | null = null
let unreadSubscribers = 0

/**
 * Shared unread-message badge count. Updates instantly from the real-time
 * socket, with a slow poll as a safety net while the tab is visible.
 */
export function useUnreadMessages() {
  const unread = useState<number>('pm_unread_messages', () => 0)
  const { isAuthenticated, user } = useAuth()
  const api = useMessagesApi()
  const socket = useMessagesSocket()

  const canMessage = computed(
    () => isAuthenticated.value && (user.value?.role === 'CUSTOMER' || user.value?.role === 'VENDOR'),
  )

  async function refreshUnread() {
    if (!canMessage.value) {
      unread.value = 0
      return
    }
    if (import.meta.client && document.visibilityState === 'hidden') return
    try {
      const owner = user.value?.id
      const count = await api.unreadCount()
      if (user.value?.id === owner) unread.value = count.unread
    } catch {
      // Badge is best-effort; keep the last known value.
    }
  }

  if (import.meta.client) {
    onMounted(() => {
      unreadSubscribers += 1
      void refreshUnread()
      if (!unreadTimer) unreadTimer = setInterval(refreshUnread, UNREAD_POLL_MS)
    })
    onBeforeUnmount(() => {
      unreadSubscribers -= 1
      if (unreadSubscribers <= 0 && unreadTimer) {
        clearInterval(unreadTimer)
        unreadTimer = null
      }
    })
    watch(() => user.value?.id, () => {
      unread.value = 0
      void refreshUnread()
    })

    const offs = [
      socket.on('message:new', ({ message }) => { if (!message.fromMe) void refreshUnread() }),
      socket.on('conversation:read', ({ byMe }) => { if (byMe) void refreshUnread() }),
    ]
    onBeforeUnmount(() => offs.forEach((off) => off()))
  }

  return { unread: readonly(unread), refreshUnread, canMessage }
}
