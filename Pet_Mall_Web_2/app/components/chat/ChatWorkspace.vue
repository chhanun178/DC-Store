<script setup lang="ts">
import ChatConversationList, { type ConversationFilter } from '~/components/chat/ChatConversationList.vue'
import ChatThread from '~/components/chat/ChatThread.vue'
import { messageApiError, useMessagesApi, useUnreadMessages } from '~/composables/chat/useMessages'
import { useMessagesSocket } from '~/composables/chat/useMessagesSocket'
import type { ChatMessage, Conversation } from '~/types/messages'

/**
 * Two-pane messaging workspace (conversation list + active thread) used by both
 * the vendor dashboard and the customer inbox.
 *
 * Real-time: new messages, read receipts and typing arrive instantly over the
 * shared Socket.IO connection. Polling remains as a safety net: slow while the
 * socket is connected, fast while it is down, paused while the tab is hidden.
 */
const props = withDefaults(defineProps<{
  accent: 'customer' | 'vendor'
  quickReplies?: string[]
  /** Tailwind height for the two-pane view (md+), sized to the page's chrome. */
  heightClass?: string
}>(), {
  heightClass: 'md:h-[calc(100dvh-11rem)]',
})

const THREAD_POLL_MS = { live: 30_000, fallback: 4_000 }
const LIST_POLL_MS = { live: 60_000, fallback: 12_000 }
const TYPING_VISIBLE_MS = 4_000
const PAGE_SIZE = 50

const api = useMessagesApi()
const { refreshUnread } = useUnreadMessages()
const socket = useMessagesSocket()
const route = useRoute()
const router = useRouter()

const conversations = ref<Conversation[]>([])
const listLoading = ref(true)
const listError = ref('')
const searchQuery = ref('')
const activeFilter = ref<ConversationFilter>('all')

const selectedId = ref<string | null>(typeof route.query.c === 'string' ? route.query.c : null)
const messages = ref<ChatMessage[]>([])
const threadLoading = ref(false)
const hasOlder = ref(false)
const loadingOlder = ref(false)
const counterpartLastReadAt = ref<string | null>(null)
const drafts = reactive<Record<string, string>>({})
const sendError = ref('')
const typingUntil = reactive<Record<string, number>>({})
const now = ref(Date.now())

const counterpartTyping = computed(() =>
  Boolean(selectedId.value && (typingUntil[selectedId.value] ?? 0) > now.value),
)

const activeConversation = computed(() =>
  conversations.value.find((c) => c.id === selectedId.value) ?? null,
)

const totalUnread = computed(() => conversations.value.reduce((sum, c) => sum + c.unreadCount, 0))

const filteredConversations = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return conversations.value.filter((c) => {
    if (activeFilter.value === 'unread' && c.unreadCount === 0) return false
    if (!q) return true
    return (
      c.counterpart.name.toLowerCase().includes(q)
      || (c.product?.name.toLowerCase().includes(q) ?? false)
      || (c.lastMessage?.body.toLowerCase().includes(q) ?? false)
    )
  })
})

const draft = computed({
  get: () => (selectedId.value ? drafts[selectedId.value] ?? '' : ''),
  set: (value: string) => {
    if (selectedId.value) drafts[selectedId.value] = value
  },
})

const isHidden = () => import.meta.client && document.visibilityState === 'hidden'

async function loadConversations(silent = false) {
  if (!silent) listLoading.value = true
  try {
    conversations.value = await api.listConversations()
    listError.value = ''
    // On wide screens open the most recent conversation by default.
    if (!selectedId.value && conversations.value[0] && window.matchMedia('(min-width: 768px) and (min-height: 501px)').matches) {
      void openConversation(conversations.value[0].id)
    }
  } catch (error) {
    if (!silent) listError.value = messageApiError(error, 'Could not load your conversations.')
  } finally {
    listLoading.value = false
  }
}

function mergeMessages(incoming: ChatMessage[]) {
  if (!incoming.length) return false
  const known = new Set(messages.value.map((m) => m.id))
  const fresh = incoming.filter((m) => !known.has(m.id))
  if (!fresh.length) return false
  let current = messages.value
  for (const m of fresh) {
    // The server copy of a message I just sent replaces its optimistic placeholder.
    if (m.fromMe) {
      const local = current.find((x) => x.pending && x.body === m.body)
      if (local) current = current.filter((x) => x !== local)
    }
  }
  messages.value = [...current, ...fresh].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  )
  return fresh.some((m) => !m.fromMe)
}

function bumpConversation(conversationId: string, message: ChatMessage, countUnread: boolean) {
  const convo = conversations.value.find((c) => c.id === conversationId)
  if (!convo) {
    void loadConversations(true)
    return
  }
  convo.lastMessage = { body: message.body, fromMe: message.fromMe }
  convo.lastMessageAt = message.createdAt
  if (countUnread) convo.unreadCount += 1
  conversations.value = [convo, ...conversations.value.filter((c) => c.id !== conversationId)]
}

async function markActiveRead() {
  const id = selectedId.value
  if (!id) return
  try {
    await api.markRead(id)
    const found = conversations.value.find((c) => c.id === id)
    if (found) found.unreadCount = 0
    void refreshUnread()
  } catch {
    // Non-critical; retried on the next poll.
  }
}

let threadRequest = 0
async function openConversation(id: string) {
  const request = ++threadRequest
  selectedId.value = id
  sendError.value = ''
  messages.value = []
  hasOlder.value = false
  counterpartLastReadAt.value = null
  threadLoading.value = true

  if (route.query.c !== id) {
    void router.replace({ query: { ...route.query, c: id } })
  }

  try {
    const page = await api.listMessages(id, { limit: PAGE_SIZE })
    if (request !== threadRequest) return
    messages.value = page.messages
    counterpartLastReadAt.value = page.counterpartLastReadAt
    hasOlder.value = page.messages.length === PAGE_SIZE
    void markActiveRead()
  } catch (error) {
    if (request !== threadRequest) return
    sendError.value = messageApiError(error, 'Could not load this conversation.')
  } finally {
    if (request === threadRequest) threadLoading.value = false
  }
}

async function loadOlder() {
  const id = selectedId.value
  const oldest = messages.value.find((m) => !m.pending)
  if (!id || !oldest || loadingOlder.value) return
  loadingOlder.value = true
  try {
    const page = await api.listMessages(id, { before: oldest.createdAt, limit: PAGE_SIZE })
    if (id !== selectedId.value) return
    const known = new Set(messages.value.map((m) => m.id))
    messages.value = [...page.messages.filter((m) => !known.has(m.id)), ...messages.value]
    hasOlder.value = page.messages.length === PAGE_SIZE
  } catch {
    // Leave the button available to retry.
  } finally {
    loadingOlder.value = false
  }
}

async function pollThread() {
  const id = selectedId.value
  if (!id || threadLoading.value || isHidden()) return
  const last = [...messages.value].reverse().find((m) => !m.pending && !m.failed)
  try {
    const page = await api.listMessages(id, last ? { after: last.createdAt, limit: 100 } : { limit: PAGE_SIZE })
    if (id !== selectedId.value) return
    counterpartLastReadAt.value = page.counterpartLastReadAt
    if (mergeMessages(page.messages)) void markActiveRead()
  } catch {
    // Transient network errors are retried on the next tick.
  }
}

async function deliver(conversationId: string, local: ChatMessage) {
  try {
    const saved = await api.sendMessage(conversationId, local.body)
    if (conversationId === selectedId.value) {
      const without = messages.value.filter((m) => m.id !== local.id && m.id !== saved.id)
      messages.value = [...without, saved]
    }
    bumpConversation(conversationId, saved, false)
  } catch (error) {
    sendError.value = messageApiError(error, 'Message could not be sent.')
    const target = messages.value.find((m) => m.id === local.id)
    if (target) {
      target.pending = false
      target.failed = true
    }
  }
}

function sendMessage(text: string) {
  const id = selectedId.value
  if (!id) return
  sendError.value = ''
  const local: ChatMessage = {
    id: `local-${crypto.randomUUID()}`,
    body: text,
    fromMe: true,
    createdAt: new Date().toISOString(),
    pending: true,
  }
  messages.value = [...messages.value, local]
  drafts[id] = ''
  void deliver(id, local)
}

function retry(message: ChatMessage) {
  const id = selectedId.value
  if (!id) return
  sendError.value = ''
  message.failed = false
  message.pending = true
  void deliver(id, message)
}

function closeThread() {
  selectedId.value = null
  const { c: _c, ...rest } = route.query
  void router.replace({ query: rest })
}

// --- Real-time events -------------------------------------------------------

const offSocket = [
  socket.on('message:new', ({ conversationId, message }) => {
    const isOpen = conversationId === selectedId.value
    if (isOpen) {
      typingUntil[conversationId] = 0
      if (mergeMessages([message]) && !isHidden()) void markActiveRead()
    }
    bumpConversation(conversationId, message, !message.fromMe && !(isOpen && !isHidden()))
  }),
  socket.on('conversation:read', ({ conversationId, readAt, byMe }) => {
    if (byMe) {
      const convo = conversations.value.find((c) => c.id === conversationId)
      if (convo) convo.unreadCount = 0
    } else if (conversationId === selectedId.value) {
      counterpartLastReadAt.value = readAt
    }
  }),
  socket.on('presence', ({ conversationId, online, lastSeenAt }) => {
    const convo = conversations.value.find((c) => c.id === conversationId)
    if (convo) convo.counterpartPresence = { online, lastSeenAt }
  }),
  socket.on('typing', ({ conversationId }) => {
    typingUntil[conversationId] = Date.now() + TYPING_VISIBLE_MS
    now.value = Date.now()
  }),
]

let lastTypingSent = 0
function onDraftInput(value: string) {
  draft.value = value
  const id = selectedId.value
  if (!id || !value.trim()) return
  if (Date.now() - lastTypingSent > 2_000) {
    lastTypingSent = Date.now()
    socket.emitTyping(id)
  }
}

// --- Fallback polling ------------------------------------------------------

let ticker: ReturnType<typeof setInterval> | undefined
let lastThreadPoll = 0
let lastListPoll = 0

function tick() {
  now.value = Date.now()
  if (isHidden()) return
  const mode = socket.connected.value ? 'live' : 'fallback'
  if (now.value - lastThreadPoll >= THREAD_POLL_MS[mode]) {
    lastThreadPoll = now.value
    void pollThread()
  }
  if (now.value - lastListPoll >= LIST_POLL_MS[mode]) {
    lastListPoll = now.value
    void loadConversations(true)
  }
}

function onVisibility() {
  if (document.visibilityState === 'visible') {
    lastThreadPoll = lastListPoll = Date.now()
    void pollThread()
    void loadConversations(true)
  }
}

// Catch up on anything missed while the socket was down.
watch(() => socket.connected.value, (connected, wasConnected) => {
  if (connected && wasConnected === false) onVisibility()
})

onMounted(async () => {
  await loadConversations()
  if (selectedId.value) void openConversation(selectedId.value)
  lastThreadPoll = lastListPoll = Date.now()
  ticker = setInterval(tick, 1_000)
  document.addEventListener('visibilitychange', onVisibility)
})

// On phones an open conversation is a full-screen view (like Messenger):
// lock the page behind it so only the thread scrolls.
useHead(() => ({
  htmlAttrs: { class: activeConversation.value ? 'max-md:overflow-hidden [@media(max-height:500px)]:overflow-hidden' : undefined },
  bodyAttrs: { class: activeConversation.value ? 'max-md:overflow-hidden [@media(max-height:500px)]:overflow-hidden' : undefined },
}))

onBeforeUnmount(() => {
  clearInterval(ticker)
  offSocket.forEach((off) => off())
  document.removeEventListener('visibilitychange', onVisibility)
})
</script>

<template>
  <div
    class="grid grid-cols-1 md:grid-cols-[minmax(240px,280px)_minmax(0,1fr)] lg:grid-cols-[300px_minmax(0,1fr)] gap-4 md:min-h-[460px] md:max-h-[880px]"
    :class="props.heightClass"
  >
    <ChatConversationList
      class="max-md:min-h-[60dvh]"
      :class="{ 'max-md:hidden': activeConversation }"
      :conversations="filteredConversations"
      :selected-id="selectedId"
      :search-query="searchQuery"
      :active-filter="activeFilter"
      :total-unread="totalUnread"
      :now="now"
      :loading="listLoading"
      :error="listError"
      :accent="props.accent"
      @update:search-query="searchQuery = $event"
      @update:active-filter="activeFilter = $event"
      @select="openConversation"
      @retry="loadConversations()"
    >
      <template v-if="conversations.length === 0" #empty>
        <slot name="empty" />
      </template>
    </ChatConversationList>

    <ChatThread
      v-if="activeConversation"
      class="max-md:fixed max-md:inset-0 max-md:z-[60] max-md:h-[100dvh] max-md:rounded-none max-md:border-0 max-md:shadow-none [@media(max-height:500px)]:fixed [@media(max-height:500px)]:inset-0 [@media(max-height:500px)]:z-[60] [@media(max-height:500px)]:h-[100dvh] [@media(max-height:500px)]:rounded-none [@media(max-height:500px)]:border-0"
      :conversation="activeConversation"
      :messages="messages"
      :loading="threadLoading"
      :has-older="hasOlder"
      :loading-older="loadingOlder"
      :draft-message="draft"
      :typing="counterpartTyping"
      :now="now"
      :live="socket.connected.value"
      :send-error="sendError"
      :counterpart-last-read-at="counterpartLastReadAt"
      :accent="props.accent"
      :quick-replies="props.quickReplies"
      @update:draft-message="onDraftInput"
      @send-message="sendMessage"
      @retry="retry"
      @load-older="loadOlder"
      @back="closeThread"
    />

    <div
      v-else
      class="flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-warm-300 bg-white/60 text-center p-8"
      :class="selectedId ? 'flex' : 'hidden md:flex'"
    >
      <svg class="w-10 h-10 text-stone-300" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
      </svg>
      <p class="text-sm font-bold text-stone-700">
        {{ selectedId && !listLoading ? 'This conversation is not available.' : 'Select a conversation' }}
      </p>
      <p class="text-xs text-stone-500">Messages you send and receive will appear here.</p>
      <button v-if="selectedId" type="button" class="md:hidden mt-2 text-sm font-semibold text-brand-700 hover:underline" @click="closeThread">
        Back to conversations
      </button>
    </div>
  </div>
</template>
