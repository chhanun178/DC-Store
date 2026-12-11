<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'
import { useMessagesSocket } from '~/composables/chat/useMessagesSocket'
import { useUnreadMessages } from '~/composables/chat/useMessages'

definePageMeta({ layout: false, middleware: ['auth'], mobileVendor: true })
useSeoMeta({ title: 'Notifications | PetMall', robots: 'noindex' })

interface Alert {
  conversationId: string
  sender: string
  preview: string
  createdAt: string
  unread: boolean
}

const { user, isVendor, authorizedFetch } = useAuth()
const { refreshUnread } = useUnreadMessages()
const socket = useMessagesSocket()
const filters = ['all', 'unread'] as const
const filter = ref<typeof filters[number]>('all')
const offset = ref(0)
const items = ref<Alert[]>([])
const hasMore = ref(false)
const loading = ref(true)
const error = ref('')
const marking = ref('')
const owner = computed(() => user.value?.id)
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
let request = 0

async function load() {
  const current = ++request
  if (!owner.value) return
  error.value = ''
  loading.value = true
  try {
    const result = await authorizedFetch<{ items: Alert[], hasMore: boolean }>('/api/v1/notifications', {
      query: { filter: filter.value, offset: offset.value },
    })
    if (current !== request) return
    if (!result.items.length && offset.value) offset.value = Math.max(0, offset.value - 25)
    items.value = result.items
    hasMore.value = result.hasMore
  } catch {
    if (current === request) error.value = 'Your notifications could not be loaded.'
  } finally {
    if (current === request) loading.value = false
  }
}

async function markRead(id: string) {
  const account = owner.value
  marking.value = id
  try {
    await authorizedFetch(`/api/v1/notifications/${id}/read`, { method: 'POST' })
    if (account === owner.value) await Promise.all([load(), refreshUnread()])
  } catch {
    if (account === owner.value) error.value = 'The conversation could not be marked as read.'
  } finally {
    marking.value = ''
  }
}

if (import.meta.client) {
  watch(owner, () => {
    items.value = []
    hasMore.value = false
    offset.value = 0
    void load()
  }, { immediate: true })
  watch([filter, offset], () => void load())
  const offMessage = socket.on('message:new', () => void load())
  const offRead = socket.on('conversation:read', event => { if (event.byMe) void load() })
  onMounted(() => window.addEventListener('focus', load))
  onBeforeUnmount(() => {
    request++
    offMessage()
    offRead()
    window.removeEventListener('focus', load)
  })
}
</script>

<template>
  <NuxtLayout :name="isVendor ? 'default' : 'marketplace'">
    <section class="mx-auto w-full max-w-3xl space-y-5 py-3" aria-labelledby="alerts-heading">
      <header v-reveal="'text'">
        <h1 id="alerts-heading" class="text-3xl font-bold tracking-tight text-stone-900">Notifications</h1>
        <p class="mt-1 text-sm text-stone-600">{{ isVendor ? 'Messages from your customers.' : 'Messages from the shops you contact.' }}</p>
      </header>
      <div v-reveal class="overflow-hidden rounded-2xl border border-warm-200 bg-white shadow-card">
        <div class="flex gap-2 border-b border-warm-200 p-4" aria-label="Filter notifications" role="group">
          <button v-for="choice in filters" :key="choice" type="button"
            class="rounded-full px-4 py-2 text-sm font-semibold" :aria-pressed="filter === choice"
            :class="filter === choice ? 'bg-stone-900 text-white' : 'bg-warm-50 text-stone-600 hover:bg-warm-100'"
            @click="filter = choice; offset = 0">{{ choice === 'all' ? 'All activity' : 'Unread' }}</button>
        </div>
        <div v-if="error" class="space-y-2 p-6" role="alert">
          <p class="text-sm text-red-700">{{ error }}</p>
          <button class="text-sm font-semibold text-brand-700 underline" @click="load">Try again</button>
        </div>
        <p v-else-if="loading && !items.length" class="p-8 text-center text-sm text-stone-500" role="status">Loading notifications…</p>
        <ul v-else-if="items.length" v-reveal.group class="divide-y divide-warm-200" :aria-busy="loading">
          <li v-for="alert in items" :key="alert.conversationId" class="flex items-start gap-3 p-4 sm:p-5" :class="alert.unread && 'bg-brand-50/40'">
            <span aria-hidden="true" class="grid size-10 shrink-0 place-items-center rounded-full bg-warm-100 font-bold text-brand-700">{{ alert.sender.slice(0, 1).toUpperCase() }}</span>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-x-3">
                <NuxtLink :to="{ path: isVendor ? '/chat' : '/messages', query: { c: alert.conversationId } }"
                  class="break-words font-semibold text-stone-900 hover:underline">{{ alert.sender }}</NuxtLink>
                <span v-if="alert.unread" class="text-xs font-semibold text-brand-700">Unread</span>
              </div>
              <p class="mt-1 break-words text-sm text-stone-600">{{ alert.preview }}</p>
              <div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-500">
                <time :datetime="alert.createdAt">{{ dates.format(new Date(alert.createdAt)) }}</time>
                <button v-if="alert.unread" :disabled="!!marking" class="font-semibold text-brand-700 hover:underline" @click="markRead(alert.conversationId)">Mark as read</button>
              </div>
            </div>
          </li>
        </ul>
        <div v-else class="px-6 py-14 text-center">
          <h2 class="font-semibold text-stone-900">{{ filter === 'unread' ? 'You’re all caught up' : 'No notifications yet' }}</h2>
          <p class="mt-1 text-sm text-stone-600">{{ filter === 'unread' ? 'Read conversations are in All activity.' : 'New messages will appear here.' }}</p>
        </div>
        <nav v-if="offset || hasMore" aria-label="Notification pages" class="flex justify-between border-t border-warm-200 p-4 text-sm font-semibold text-brand-700">
          <button :disabled="loading || !offset" class="disabled:opacity-40" @click="offset -= 25">Previous</button>
          <button :disabled="loading || !hasMore" class="disabled:opacity-40" @click="offset += 25">Next</button>
        </nav>
      </div>
    </section>
  </NuxtLayout>
</template>
