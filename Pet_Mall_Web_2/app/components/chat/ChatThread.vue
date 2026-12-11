<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { MESSAGE_MAX_LENGTH, type ChatMessage, type Conversation } from '~/types/messages'
import { dayKey, formatActiveStatus, formatClockTime, formatDayDivider, initialsOf } from '~/utils/chatFormat'

const props = defineProps<{
  conversation: Conversation
  messages: ChatMessage[]
  loading: boolean
  hasOlder: boolean
  loadingOlder: boolean
  draftMessage: string
  sendError: string
  counterpartLastReadAt: string | null
  accent: 'customer' | 'vendor'
  /** The other person is typing right now. */
  typing?: boolean
  /** Real-time connection is up. */
  live?: boolean
  /** Current time (ms), ticking, for "Active 5m ago" labels. */
  now?: number
  quickReplies?: string[]
}>()

const emit = defineEmits<{
  'update:draftMessage': [value: string]
  sendMessage: [text: string]
  retry: [message: ChatMessage]
  loadOlder: []
  back: []
}>()

const GROUP_GAP_MS = 2 * 60_000

const messageContainer = ref<HTMLElement | null>(null)
const input = ref<HTMLTextAreaElement | null>(null)
const showNewPill = ref(false)
const suppressAnimation = ref(false)

const prefersReducedMotion = () =>
  import.meta.client && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const isNearBottom = () => {
  const el = messageContainer.value
  return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 120
}

const scrollToBottom = async (smooth = false) => {
  await nextTick()
  const el = messageContainer.value
  if (!el) return
  el.scrollTo({ top: el.scrollHeight, behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto' })
  showNewPill.value = false
}

const onScroll = () => {
  if (showNewPill.value && isNearBottom()) showNewPill.value = false
}

// New conversation or finished loading: jump to the latest message instantly.
watch(() => props.conversation.id, () => {
  showNewPill.value = false
  void scrollToBottom()
})
watch(() => props.loading, (loading) => { if (!loading) void scrollToBottom() })

// New messages: follow along if near the bottom or it's my own message;
// otherwise offer a "New messages" pill like Messenger.
watch(
  () => props.messages.at(-1)?.id,
  (latest, previous) => {
    if (!latest || latest === previous || props.loading) return
    const last = props.messages.at(-1)!
    if (last.fromMe || isNearBottom()) void scrollToBottom(true)
    else showNewPill.value = true
  },
)

// The typing bubble appears at the bottom; keep it in view.
watch(() => props.typing, (typing) => { if (typing && isNearBottom()) void scrollToBottom(true) })

// Older history is prepended: no pop-in animation, and keep the viewport steady.
watch(
  () => props.messages[0]?.id,
  (first, previous) => {
    if (previous && first !== previous) {
      suppressAnimation.value = true
      setTimeout(() => { suppressAnimation.value = false }, 400)
    }
  },
  { flush: 'pre' },
)
let heightBeforeOlder = 0
watch(() => props.loadingOlder, async (loadingOlder) => {
  const el = messageContainer.value
  if (!el) return
  if (loadingOlder) {
    heightBeforeOlder = el.scrollHeight
    return
  }
  await nextTick()
  el.scrollTop += el.scrollHeight - heightBeforeOlder
})

const time = (m: ChatMessage) => new Date(m.createdAt).getTime()

/** Messenger-style grouping: consecutive messages from one sender within 2 min. */
const rows = computed(() =>
  props.messages.map((msg, i) => {
    const prev = props.messages[i - 1]
    const next = props.messages[i + 1]
    const newDay = !prev || dayKey(prev.createdAt) !== dayKey(msg.createdAt)
    const joinsPrev = Boolean(prev && !newDay && prev.fromMe === msg.fromMe && time(msg) - time(prev) < GROUP_GAP_MS)
    const joinsNext = Boolean(
      next && dayKey(next.createdAt) === dayKey(msg.createdAt) && next.fromMe === msg.fromMe && time(next) - time(msg) < GROUP_GAP_MS,
    )
    return { msg, newDay, joinsPrev, joinsNext }
  }),
)

const bubbleShape = (fromMe: boolean, joinsPrev: boolean, joinsNext: boolean) => {
  if (fromMe) return [joinsPrev && 'rounded-tr-md', joinsNext && 'rounded-br-md']
  return [joinsPrev && 'rounded-tl-md', joinsNext && 'rounded-bl-md']
}

const lastReadMineId = computed(() => {
  if (!props.counterpartLastReadAt) return null
  const readAt = new Date(props.counterpartLastReadAt).getTime()
  for (let i = props.messages.length - 1; i >= 0; i--) {
    const m = props.messages[i]!
    if (m.fromMe && !m.pending && time(m) <= readAt) return m.id
  }
  return null
})

const lastMineId = computed(() => [...props.messages].reverse().find((m) => m.fromMe)?.id ?? null)

const remaining = computed(() => MESSAGE_MAX_LENGTH - props.draftMessage.length)

const resetHeight = () => {
  if (input.value) input.value.style.height = 'auto'
}

const handleSend = () => {
  const trimmed = props.draftMessage.trim()
  if (!trimmed || trimmed.length > MESSAGE_MAX_LENGTH) return
  emit('sendMessage', trimmed)
  void nextTick(() => {
    resetHeight()
    input.value?.focus()
  })
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    handleSend()
  }
}

const autoGrow = (event: Event) => {
  const el = event.target as HTMLTextAreaElement
  emit('update:draftMessage', el.value)
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 140)}px`
}

const activeStatus = computed(() => formatActiveStatus(props.conversation.counterpartPresence, props.now ?? Date.now()))
const isOnline = computed(() => Boolean(props.conversation.counterpartPresence?.online))

const bubbleMine = computed(() => props.accent === 'vendor' ? 'bg-[#9A3412]' : 'bg-brand-600')
const sendButton = computed(() => props.accent === 'vendor' ? 'bg-[#9A3412] hover:bg-[#7C2D12]' : 'bg-brand-600 hover:bg-brand-700')
const avatarTone = computed(() =>
  props.conversation.counterpart.role === 'VENDOR' ? 'bg-[#E8F3EF] text-[#1B6B52]' : 'bg-brand-50 text-brand-700',
)
</script>

<template>
  <section class="flex flex-col bg-white rounded-2xl border border-warm-200/90 shadow-card overflow-hidden h-full min-h-0" :aria-label="`Conversation with ${conversation.counterpart.name}`">
    <!-- Header -->
    <div class="px-3 sm:px-5 py-2.5 sm:py-3 pt-[max(0.625rem,env(safe-area-inset-top))] sm:pt-3 border-b border-warm-200/80 flex items-center gap-3 bg-white">
      <button
        type="button"
        class="md:hidden [@media(max-height:500px)]:!block -ml-2 p-2 rounded-xl text-stone-600 hover:bg-warm-50"
        aria-label="Back to conversations"
        @click="emit('back')"
      >
        <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <span class="relative shrink-0">
        <span
          class="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ring-1 ring-warm-200"
          :class="avatarTone"
          aria-hidden="true"
        >
          {{ initialsOf(conversation.counterpart.name) }}
        </span>
        <Transition name="status-fade">
          <span v-if="isOnline" class="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white" aria-hidden="true" />
        </Transition>
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="text-sm sm:text-base font-bold text-stone-900 truncate">{{ conversation.counterpart.name }}</h2>
        <p class="text-xs text-stone-500 truncate">
          <Transition name="status-fade" mode="out-in">
            <span v-if="typing" key="typing" class="font-semibold text-emerald-700">typing…</span>
            <span v-else key="role">
              <span v-if="activeStatus" :class="isOnline ? 'text-emerald-700 font-semibold' : ''">{{ activeStatus }}</span>
              <template v-else>{{ conversation.counterpart.role === 'VENDOR' ? 'Seller' : 'Customer' }}</template>
              <template v-if="conversation.product">
                • About
                <NuxtLink
                  :to="`/marketplace/products/${conversation.product.id}`"
                  class="font-semibold text-stone-700 hover:underline"
                >{{ conversation.product.name }}</NuxtLink>
              </template>
            </span>
          </Transition>
        </p>
      </div>
      <!-- Only surfaces when the real-time connection is down (Messenger shows nothing when healthy). -->
      <Transition name="status-fade">
        <span
          v-if="live === false"
          class="inline-flex shrink-0 items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-semibold"
          title="Reconnecting… messages may be delayed"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
          <span class="max-sm:sr-only">Reconnecting</span>
        </span>
      </Transition>
    </div>

    <!-- Messages -->
    <div class="relative flex-1 min-h-0">
      <div
        ref="messageContainer"
        class="h-full overflow-y-auto px-3 sm:px-5 py-4 bg-warm-50/45"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        @scroll.passive="onScroll"
      >
        <div v-if="loading" class="h-full flex items-center justify-center">
          <div class="typing-dots flex gap-1" role="status" aria-label="Loading messages">
            <span /><span /><span />
          </div>
        </div>

        <template v-else>
          <div v-if="hasOlder" class="flex justify-center mb-3">
            <button
              type="button"
              class="px-3 py-1 rounded-full bg-white border border-warm-200 text-xs font-semibold text-stone-600 hover:bg-warm-50 disabled:opacity-60"
              :disabled="loadingOlder"
              @click="emit('loadOlder')"
            >
              {{ loadingOlder ? 'Loading…' : 'Load earlier messages' }}
            </button>
          </div>

          <div v-if="messages.length === 0" class="h-full flex flex-col items-center justify-center text-center gap-2 py-10">
            <span class="w-14 h-14 rounded-full flex items-center justify-center text-lg font-bold ring-1 ring-warm-200" :class="avatarTone" aria-hidden="true">
              {{ initialsOf(conversation.counterpart.name) }}
            </span>
            <p class="text-sm font-bold text-stone-700">Say hello to {{ conversation.counterpart.name }}</p>
            <p class="text-xs text-stone-500 max-w-xs">Messages are private between you two.</p>
          </div>

          <TransitionGroup
            :key="conversation.id"
            tag="div"
            name="bubble"
            :class="{ 'no-bubble-anim': suppressAnimation }"
          >
            <div
              v-for="row in rows"
              :key="row.msg.id"
              :class="row.newDay ? 'pt-3' : row.joinsPrev ? 'pt-0.5' : 'pt-3'"
            >
              <div v-if="row.newDay" class="flex items-center justify-center pb-3">
                <span class="px-3 py-1 rounded-full bg-white border border-warm-200/80 text-[11px] font-semibold text-stone-500 shadow-sm">
                  {{ formatDayDivider(row.msg.createdAt) }}
                </span>
              </div>

              <div class="flex items-end gap-2" :class="row.msg.fromMe ? 'justify-end' : 'justify-start'">
                <!-- Counterpart avatar beside the last bubble of each group -->
                <span
                  v-if="!row.msg.fromMe"
                  class="w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-[10px] font-bold"
                  :class="row.joinsNext ? 'invisible' : avatarTone"
                  aria-hidden="true"
                >{{ initialsOf(conversation.counterpart.name) }}</span>

                <div
                  class="bubble max-w-[80%] sm:max-w-[70%] px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] rounded-[20px] transition-opacity duration-300"
                  :class="[
                    row.msg.fromMe ? `${bubbleMine} text-white origin-bottom-right` : 'bg-white border border-warm-200/90 text-stone-800 origin-bottom-left',
                    bubbleShape(row.msg.fromMe, row.joinsPrev, row.joinsNext),
                    { 'opacity-60': row.msg.pending, 'ring-2 ring-red-400': row.msg.failed },
                  ]"
                  :title="formatClockTime(row.msg.createdAt)"
                >{{ row.msg.body }}</div>
              </div>

              <div
                v-if="!row.joinsNext || row.msg.failed || row.msg.pending || row.msg.id === lastMineId"
                class="mt-1 px-1 flex items-center gap-1.5 text-[11px] text-stone-400 font-medium"
                :class="row.msg.fromMe ? 'justify-end' : 'pl-9'"
              >
                <template v-if="row.msg.failed">
                  <span class="text-red-600 font-semibold">Not sent.</span>
                  <button type="button" class="font-semibold text-red-700 hover:underline" @click="emit('retry', row.msg)">Retry</button>
                </template>
                <template v-else-if="row.msg.pending">Sending…</template>
                <template v-else>
                  <time v-if="!row.joinsNext" :datetime="row.msg.createdAt">{{ formatClockTime(row.msg.createdAt) }}</time>
                  <template v-if="row.msg.fromMe && row.msg.id === lastMineId">
                    <span v-if="!row.joinsNext" aria-hidden="true">•</span>
                    <Transition name="status-fade" mode="out-in">
                      <span v-if="row.msg.id === lastReadMineId" key="read" class="text-[#1B6B52] font-semibold">Seen</span>
                      <span v-else key="sent">Sent</span>
                    </Transition>
                  </template>
                </template>
              </div>
            </div>
          </TransitionGroup>

          <!-- Typing indicator -->
          <Transition name="typing">
            <div v-if="typing" class="flex items-end gap-2 pt-3" aria-live="polite">
              <span class="w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-[10px] font-bold" :class="avatarTone" aria-hidden="true">
                {{ initialsOf(conversation.counterpart.name) }}
              </span>
              <div class="typing-dots flex gap-1 px-4 py-3 rounded-[20px] bg-white border border-warm-200/90">
                <span /><span /><span />
                <span class="sr-only">{{ conversation.counterpart.name }} is typing</span>
              </div>
            </div>
          </Transition>
        </template>
      </div>

      <!-- "New messages" pill when scrolled up -->
      <Transition name="pill">
        <button
          v-if="showNewPill"
          type="button"
          class="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-white text-xs font-bold shadow-lg"
          :class="sendButton"
          @click="scrollToBottom(true)"
        >
          New messages
          <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 5v14M19 12l-7 7-7-7" />
          </svg>
        </button>
      </Transition>
    </div>

    <!-- Composer -->
    <div class="border-t border-warm-200/80 bg-white p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4 space-y-2.5">
      <div v-if="quickReplies?.length" class="flex items-center gap-2 overflow-x-auto no-scrollbar [@media(max-height:500px)]:hidden">
        <span class="text-[11px] font-bold uppercase tracking-wider text-stone-400 shrink-0">Quick replies:</span>
        <button
          v-for="reply in quickReplies"
          :key="reply"
          type="button"
          class="px-3 py-1 rounded-full bg-warm-50 hover:bg-[#FFF6ED] border border-warm-200 hover:border-[#FED7AA] text-xs font-semibold text-stone-700 hover:text-[#9A3412] transition-all active:scale-95 shrink-0"
          @click="emit('update:draftMessage', reply); input?.focus()"
        >
          {{ reply }}
        </button>
      </div>

      <Transition name="status-fade">
        <p v-if="sendError" role="alert" class="text-xs font-semibold text-red-700">{{ sendError }}</p>
      </Transition>

      <form class="flex items-end gap-2" @submit.prevent="handleSend">
        <label :for="`composer-${conversation.id}`" class="sr-only">Message {{ conversation.counterpart.name }}</label>
        <textarea
          :id="`composer-${conversation.id}`"
          ref="input"
          :value="draftMessage"
          rows="1"
          :maxlength="MESSAGE_MAX_LENGTH"
          placeholder="Message…"
          class="flex-1 resize-none max-h-[140px] px-4 py-2.5 rounded-[22px] bg-warm-50/70 border border-warm-200 text-base sm:text-sm text-stone-800 placeholder-stone-400 focus:outline-none focus:bg-white focus:border-brand-500 transition-colors"
          @input="autoGrow"
          @keydown="onKeydown"
        />
        <button
          type="submit"
          :disabled="!draftMessage.trim()"
          class="send-btn w-11 h-11 rounded-full inline-flex items-center justify-center text-white shadow-sm transition-all duration-200 active:scale-90 shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
          :class="sendButton"
          aria-label="Send message"
        >
          <svg class="w-5 h-5 transition-transform duration-200" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M3.4 20.4l17.45-7.48a1 1 0 000-1.84L3.4 3.6a.993.993 0 00-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .71.73 1.2 1.39.91z" />
          </svg>
        </button>
      </form>
      <p class="flex justify-between text-[11px] text-stone-400 [@media(max-height:500px)]:hidden">
        <span class="hidden sm:inline">Enter to send • Shift + Enter for a new line</span>
        <span v-if="remaining < 200" :class="{ 'text-red-600 font-semibold': remaining < 20 }">{{ remaining }} characters left</span>
      </p>
    </div>
  </section>
</template>

<style scoped>
/* New bubble: springy pop from the sender's side (Messenger-like). */
.bubble-enter-active .bubble {
  transition: transform 0.34s cubic-bezier(0.2, 1.3, 0.4, 1), opacity 0.2s ease-out;
}
.bubble-enter-from .bubble {
  opacity: 0;
  transform: translateY(10px) scale(0.85);
}
.bubble-enter-active {
  transition: opacity 0.2s ease-out;
}
.bubble-enter-from {
  opacity: 0;
}
.bubble-move {
  transition: transform 0.25s ease;
}
.no-bubble-anim .bubble-enter-active,
.no-bubble-anim .bubble-enter-active .bubble {
  transition: none;
}

/* Typing indicator */
.typing-enter-active,
.typing-leave-active {
  transition: opacity 0.2s ease, transform 0.25s cubic-bezier(0.2, 1.3, 0.4, 1);
  transform-origin: bottom left;
}
.typing-enter-from,
.typing-leave-to {
  opacity: 0;
  transform: translateY(6px) scale(0.8);
}
.typing-dots span:not(.sr-only) {
  width: 7px;
  height: 7px;
  border-radius: 9999px;
  background: #a8a29e;
  animation: typing-bounce 1.2s infinite ease-in-out;
}
.typing-dots span:nth-child(2) { animation-delay: 0.15s; }
.typing-dots span:nth-child(3) { animation-delay: 0.3s; }
@keyframes typing-bounce {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.45; }
  30% { transform: translateY(-5px); opacity: 1; }
}

/* Small status swaps: Sent → Seen, role → typing… */
.status-fade-enter-active,
.status-fade-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.status-fade-enter-from { opacity: 0; transform: translateY(3px); }
.status-fade-leave-to { opacity: 0; transform: translateY(-3px); }

/* "New messages" pill */
.pill-enter-active,
.pill-leave-active {
  transition: opacity 0.2s ease, transform 0.25s cubic-bezier(0.2, 1.3, 0.4, 1);
}
.pill-enter-from,
.pill-leave-to {
  opacity: 0;
  transform: translate(-50%, 10px);
}

.send-btn:not(:disabled):hover svg { transform: translateX(2px) rotate(-8deg); }


@media (prefers-reduced-motion: reduce) {
  .bubble-enter-active, .bubble-enter-active .bubble, .bubble-move,
  .typing-enter-active, .typing-leave-active,
  .status-fade-enter-active, .status-fade-leave-active,
  .pill-enter-active, .pill-leave-active {
    transition: none;
  }
  .typing-dots span { animation: none; }
}
</style>
