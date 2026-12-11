<script setup lang="ts">
import type { Conversation } from '~/types/messages'
import { activeAgo, formatChatTime, initialsOf } from '~/utils/chatFormat'

export type ConversationFilter = 'all' | 'unread'

const props = defineProps<{
  conversations: Conversation[]
  selectedId: string | null
  searchQuery: string
  activeFilter: ConversationFilter
  totalUnread: number
  now: number
  loading: boolean
  error: string
  accent: 'customer' | 'vendor'
}>()

const emit = defineEmits<{
  'update:searchQuery': [value: string]
  'update:activeFilter': [value: ConversationFilter]
  select: [id: string]
  retry: []
}>()

const filterTabs: Array<{ id: ConversationFilter, label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
]

const selectedClass = computed(() =>
  props.accent === 'vendor'
    ? 'bg-[#FFF6ED] border-l-[#D46213]'
    : 'bg-brand-50 border-l-brand-600',
)
</script>

<template>
  <aside class="flex flex-col bg-white rounded-2xl border border-warm-200/90 shadow-card overflow-hidden h-full min-h-0">
    <div class="p-4 border-b border-warm-200/80 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <h2 class="text-base font-bold text-stone-900">Conversations</h2>
          <span
            v-if="totalUnread > 0"
            class="px-2 py-0.5 rounded-full bg-[#E53E3E] text-white text-[11px] font-bold leading-none"
          >
            {{ totalUnread }} new
          </span>
        </div>
        <span class="text-[11px] font-semibold text-stone-500">
          {{ conversations.length }} {{ conversations.length === 1 ? 'thread' : 'threads' }}
        </span>
      </div>

      <div class="relative">
        <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35" />
          </svg>
        </div>
        <input
          :value="props.searchQuery"
          type="search"
          maxlength="100"
          :placeholder="accent === 'vendor' ? 'Search customers or products…' : 'Search shops or products…'"
          aria-label="Search conversations"
          class="w-full pl-9 pr-3 py-2 rounded-xl bg-warm-50/70 border border-warm-200 text-sm text-stone-800 placeholder-stone-400 focus:outline-none focus:bg-white focus:border-brand-500 transition-colors"
          @input="emit('update:searchQuery', ($event.target as HTMLInputElement).value)"
        />
      </div>

      <div class="grid grid-cols-2 gap-1 bg-warm-100/80 p-1 rounded-xl border border-warm-200/80" role="tablist" aria-label="Filter conversations">
        <button
          v-for="tab in filterTabs"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="props.activeFilter === tab.id"
          class="py-1.5 rounded-lg text-xs font-bold transition-all"
          :class="props.activeFilter === tab.id ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'"
          @click="emit('update:activeFilter', tab.id)"
        >
          {{ tab.label }}
        </button>
      </div>
    </div>

    <div class="flex-1 min-h-0 overflow-y-auto">
      <div v-if="loading && conversations.length === 0" class="p-4 space-y-3" aria-busy="true">
        <p class="sr-only" role="status">Loading conversations…</p>
        <div v-for="n in 4" :key="n" class="flex gap-3 motion-safe:animate-pulse" aria-hidden="true">
          <div class="w-11 h-11 rounded-full bg-warm-100" />
          <div class="flex-1 space-y-2 py-1">
            <div class="h-3 w-2/3 rounded bg-warm-100" />
            <div class="h-3 w-full rounded bg-warm-100" />
          </div>
        </div>
      </div>

      <div v-else-if="error && conversations.length === 0" class="p-8 text-center space-y-3">
        <p role="alert" class="text-sm font-semibold text-stone-700">{{ error }}</p>
        <button type="button" class="text-sm font-semibold text-brand-700 hover:underline" @click="emit('retry')">
          Try again
        </button>
      </div>

      <template v-else>
        <TransitionGroup tag="div" name="convo" class="divide-y divide-warm-100">
        <button
          v-for="item in props.conversations"
          :key="item.id"
          type="button"
          class="w-full text-left p-3.5 transition-colors flex items-start gap-3 border-l-4 bg-white"
          :class="item.id === props.selectedId ? selectedClass : 'hover:bg-warm-50/80 border-l-transparent'"
          :aria-current="item.id === props.selectedId ? 'true' : undefined"
          @click="emit('select', item.id)"
        >
          <span class="relative shrink-0">
            <span
              class="w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold ring-1 ring-warm-200"
              :class="item.counterpart.role === 'VENDOR' ? 'bg-[#E8F3EF] text-[#1B6B52]' : 'bg-brand-50 text-brand-700'"
              aria-hidden="true"
            >
              {{ initialsOf(item.counterpart.name) }}
            </span>
            <!-- Messenger-style active status -->
            <Transition name="presence" mode="out-in">
              <span
                v-if="item.counterpartPresence?.online"
                key="on"
                class="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-white"
                title="Active now"
              ><span class="sr-only">Active now</span></span>
              <span
                v-else-if="activeAgo(item.counterpartPresence?.lastSeenAt ?? null, now)"
                key="ago"
                class="absolute -bottom-1 -right-1.5 px-1 rounded-full bg-emerald-50 text-emerald-800 text-[9px] font-bold leading-[14px] ring-2 ring-white"
                :title="`Active ${activeAgo(item.counterpartPresence?.lastSeenAt ?? null, now)} ago`"
              >{{ activeAgo(item.counterpartPresence?.lastSeenAt ?? null, now) }}</span>
            </Transition>
          </span>

          <span class="min-w-0 flex-1">
            <span class="flex items-center justify-between gap-2">
              <span class="text-sm font-bold text-stone-900 truncate">{{ item.counterpart.name }}</span>
              <span
                class="text-[11px] shrink-0"
                :class="item.unreadCount > 0 ? 'font-bold text-[#D46213]' : 'font-medium text-stone-400'"
              >
                {{ formatChatTime(item.lastMessageAt) }}
              </span>
            </span>

            <span v-if="item.product" class="mt-0.5 block">
              <span class="inline-block max-w-full truncate px-1.5 py-0.5 rounded-md bg-warm-100 text-stone-700 text-[10px] font-semibold align-middle">
                {{ item.product.name }}
              </span>
            </span>

            <span class="flex items-center justify-between gap-2 mt-1.5">
              <span
                class="text-xs truncate"
                :class="item.unreadCount > 0 ? 'font-semibold text-stone-800' : 'text-stone-500'"
              >
                <template v-if="item.lastMessage">
                  <span v-if="item.lastMessage.fromMe" class="text-stone-400">You: </span>{{ item.lastMessage.body }}
                </template>
                <template v-else>No messages yet</template>
              </span>
              <Transition name="badge">
                <span
                  v-if="item.unreadCount > 0"
                  class="min-w-5 h-5 px-1 rounded-full bg-[#E53E3E] text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                >
                  <span class="sr-only">Unread messages: </span>{{ item.unreadCount > 99 ? '99+' : item.unreadCount }}
                </span>
              </Transition>
            </span>
          </span>
        </button>
        </TransitionGroup>

        <div v-if="props.conversations.length === 0" class="p-8 text-center space-y-2">
          <slot name="empty">
            <p class="text-sm font-bold text-stone-700">No conversations found</p>
            <p class="text-xs text-stone-500">Try clearing your search or filter.</p>
          </slot>
        </div>
      </template>
    </div>
  </aside>
</template>

<style scoped>
/* Conversations glide to their new position when a message arrives. */
.convo-move { transition: transform 0.35s cubic-bezier(0.2, 0.9, 0.3, 1); }
.convo-enter-active { transition: opacity 0.25s ease, transform 0.3s cubic-bezier(0.2, 1.2, 0.4, 1); }
.convo-enter-from { opacity: 0; transform: translateY(-8px); }
.convo-leave-active { display: none; }

/* Active dot pops in/out like Messenger. */
.presence-enter-active { transition: transform 0.25s cubic-bezier(0.2, 1.4, 0.4, 1), opacity 0.2s ease; }
.presence-leave-active { transition: transform 0.15s ease, opacity 0.15s ease; }
.presence-enter-from, .presence-leave-to { opacity: 0; transform: scale(0.3); }

/* Unread badge pops on each new message. */
.badge-enter-active { animation: badge-pop 0.35s cubic-bezier(0.2, 1.4, 0.4, 1); }
.badge-leave-active { transition: opacity 0.15s ease, transform 0.15s ease; }
.badge-leave-to { opacity: 0; transform: scale(0.5); }
@keyframes badge-pop {
  0% { transform: scale(0.3); opacity: 0; }
  100% { transform: scale(1); opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .convo-move, .convo-enter-active, .badge-enter-active, .badge-leave-active { transition: none; animation: none; }
}
</style>
