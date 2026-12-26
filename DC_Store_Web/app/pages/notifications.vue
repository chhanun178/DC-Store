<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'
import { useMessagesSocket } from '~/composables/chat/useMessagesSocket'
import { useUnreadMessages } from '~/composables/chat/useMessages'
import { useNotifications, type NotificationItem } from '~/composables/useNotifications'

definePageMeta({ layout: false, middleware: ['auth'], mobileVendor: true })
useSeoMeta({ title: 'Notifications | DC Store', robots: 'noindex' })

const { user, isVendor, authorizedFetch } = useAuth()
const { refreshUnread } = useUnreadMessages()
const { refreshNotificationsCount, totalUnread } = useNotifications()
const socket = useMessagesSocket()

const filterChoices = [
  { id: 'all', label: 'All activity' },
  { id: 'unread', label: 'Unread' },
  { id: 'orders', label: 'Orders' },
  { id: 'messages', label: 'Messages' },
] as const

type FilterTab = (typeof filterChoices)[number]['id']

const activeFilter = ref<FilterTab>('all')
const offset = ref(0)
const items = ref<NotificationItem[]>([])
const hasMore = ref(false)
const loading = ref(true)
const error = ref('')
const marking = ref('')
const markingAll = ref(false)
const owner = computed(() => user.value?.id)
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
let request = 0

function statusBadge(alert: NotificationItem): { label: string, classes: string } | null {
  if (alert.kind !== 'order') return null
  switch (alert.eventType) {
    case 'order_placed':
      return { label: 'New Order', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
    case 'order_packed':
      return { label: 'Packed', classes: 'bg-amber-50 text-amber-800 border-amber-200' }
    case 'order_ready_for_pickup':
      return { label: 'Ready for Pickup', classes: 'bg-blue-50 text-blue-700 border-blue-200' }
    case 'order_shipped':
      return { label: 'Shipped', classes: 'bg-sky-50 text-sky-800 border-sky-200' }
    case 'order_delivered':
      return { label: 'Delivered', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
    case 'order_cancelled':
      return { label: 'Cancelled', classes: 'bg-rose-50 text-rose-700 border-rose-200' }
    default:
      return { label: 'Order Update', classes: 'bg-stone-100 text-stone-700 border-stone-200' }
  }
}

function alertDestination(alert: NotificationItem) {
  if (alert.kind === 'order') {
    if (isVendor.value) {
      return { path: '/orders', query: alert.orderNumber ? { q: alert.orderNumber } : {} }
    }
    const targetId = alert.orderId || alert.customerOrderId
    return targetId ? `/profile/orders/${encodeURIComponent(targetId)}` : '/profile/orders'
  }
  return {
    path: isVendor.value ? '/chat' : '/messages',
    query: { c: alert.conversationId },
  }
}

function alertReadId(alert: NotificationItem): string {
  return alert.kind === 'order'
    ? (alert.notificationId || alert.id)
    : (alert.conversationId || alert.id)
}

async function load() {
  const current = ++request
  if (!owner.value) return
  error.value = ''
  loading.value = true
  try {
    const query: Record<string, string | number> = {
      filter: activeFilter.value === 'unread' ? 'unread' : 'all',
      offset: offset.value,
    }
    if (activeFilter.value === 'orders' || activeFilter.value === 'messages') {
      query.kind = activeFilter.value
    }
    const result = await authorizedFetch<{ items: NotificationItem[], hasMore: boolean }>(
      '/api/v1/notifications',
      { query },
    )
    if (current !== request) return
    if (!result.items.length && offset.value) {
      offset.value = Math.max(0, offset.value - 25)
    }
    items.value = result.items
    hasMore.value = result.hasMore
  } catch {
    if (current === request) error.value = 'Your notifications could not be loaded.'
  } finally {
    if (current === request) loading.value = false
  }
}

async function markRead(alert: NotificationItem) {
  const account = owner.value
  const id = alertReadId(alert)
  marking.value = id
  try {
    await authorizedFetch(`/api/v1/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    })
    if (account === owner.value) {
      await Promise.all([load(), refreshUnread(), refreshNotificationsCount()])
    }
  } catch {
    if (account === owner.value) error.value = 'The notification could not be marked as read.'
  } finally {
    marking.value = ''
  }
}

async function markAllRead() {
  const account = owner.value
  markingAll.value = true
  try {
    await authorizedFetch('/api/v1/notifications/read-all', { method: 'POST' })
    if (account === owner.value) {
      await Promise.all([load(), refreshUnread(), refreshNotificationsCount()])
    }
  } catch {
    if (account === owner.value) error.value = 'Could not mark all notifications as read.'
  } finally {
    markingAll.value = false
  }
}

if (import.meta.client) {
  watch(
    owner,
    () => {
      items.value = []
      hasMore.value = false
      offset.value = 0
      void load()
    },
    { immediate: true },
  )
  watch([activeFilter, offset], () => void load())
  const offs = [
    socket.on('message:new', () => void load()),
    socket.on('conversation:read', (event) => {
      if (event.byMe) void load()
    }),
    socket.on('order:notification', () => void load()),
    socket.on('notification:read', () => void load()),
  ]
  onMounted(() => window.addEventListener('focus', load))
  onBeforeUnmount(() => {
    request++
    offs.forEach((off) => off())
    window.removeEventListener('focus', load)
  })
}
</script>

<template>
  <NuxtLayout :name="isVendor ? 'default' : 'marketplace'">
    <section class="mx-auto w-full max-w-3xl space-y-5 py-3" aria-labelledby="alerts-heading">
      <header v-reveal="'text'" class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="alerts-heading" class="text-3xl font-bold tracking-tight text-stone-900">
            Notifications
          </h1>
          <p class="mt-1 text-sm text-stone-600">
            {{
              isVendor
                ? 'Real-time incoming order & payment alerts and customer messages.'
                : 'Real-time order status updates and messages from the shops you contact.'
            }}
          </p>
        </div>

        <button
          v-if="totalUnread > 0"
          type="button"
          :disabled="markingAll"
          class="rounded-xl border border-warm-200 bg-white px-3.5 py-2 text-xs font-bold text-brand-700 hover:bg-warm-50 disabled:opacity-50"
          @click="markAllRead"
        >
          {{ markingAll ? 'Marking…' : 'Mark all as read' }}
        </button>
      </header>

      <div v-reveal class="overflow-hidden rounded-2xl bg-white shadow-card">
        <div
          class="flex flex-wrap gap-2 border-b border-warm-200 p-4"
          aria-label="Filter notifications"
          role="group"
        >
          <button
            v-for="choice in filterChoices"
            :key="choice.id"
            type="button"
            class="rounded-full px-4 py-2 text-sm font-semibold transition-colors"
            :aria-pressed="activeFilter === choice.id"
            :class="
              activeFilter === choice.id
                ? 'bg-stone-900 text-white'
                : 'bg-warm-50 text-stone-600 hover:bg-warm-100'
            "
            @click="activeFilter = choice.id; offset = 0"
          >
            {{ choice.label }}
          </button>
        </div>

        <div v-if="error" class="space-y-2 p-6" role="alert">
          <p class="text-sm text-red-700">{{ error }}</p>
          <button class="text-sm font-semibold text-brand-700 underline" @click="load">
            Try again
          </button>
        </div>

        <p
          v-else-if="loading && !items.length"
          class="p-8 text-center text-sm text-stone-500"
          role="status"
        >
          Loading notifications…
        </p>

        <ul
          v-else-if="items.length"
          v-reveal.group
          class="divide-y divide-warm-200"
          :aria-busy="loading"
        >
          <li
            v-for="alert in items"
            :key="`${alert.kind}-${alert.id}`"
            class="flex items-start gap-3.5 p-4 sm:p-5 transition-colors"
            :class="alert.unread && 'bg-brand-50/40'"
          >
            <span
              v-if="alert.kind === 'order'"
              aria-hidden="true"
              class="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 border border-amber-200/70 text-amber-800"
            >
              <svg class="size-5" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
            </span>
            <span
              v-else
              aria-hidden="true"
              class="grid size-10 shrink-0 place-items-center rounded-full bg-warm-100 font-bold text-brand-700"
            >
              {{ alert.sender.slice(0, 1).toUpperCase() }}
            </span>

            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <NuxtLink
                  :to="alertDestination(alert)"
                  class="break-words font-semibold text-stone-900 hover:underline"
                  @click="alert.unread ? markRead(alert) : undefined"
                >
                  {{ alert.kind === 'order' ? (alert.title || `Order #${alert.orderNumber}`) : alert.sender }}
                </NuxtLink>

                <span
                  v-if="statusBadge(alert)"
                  class="rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                  :class="statusBadge(alert)!.classes"
                >
                  {{ statusBadge(alert)!.label }}
                </span>

                <span v-if="alert.unread" class="text-xs font-bold text-brand-700">
                  • Unread
                </span>
              </div>

              <p class="mt-1 break-words text-sm text-stone-600">{{ alert.preview }}</p>

              <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500">
                <time :datetime="alert.createdAt">{{ dates.format(new Date(alert.createdAt)) }}</time>
                <NuxtLink
                  :to="alertDestination(alert)"
                  class="font-semibold text-stone-700 hover:text-brand-700 hover:underline"
                  @click="alert.unread ? markRead(alert) : undefined"
                >
                  {{ alert.kind === 'order' ? (isVendor ? 'Manage order →' : 'View order →') : 'Open chat →' }}
                </NuxtLink>
                <button
                  v-if="alert.unread"
                  :disabled="!!marking"
                  class="font-semibold text-brand-700 hover:underline"
                  @click="markRead(alert)"
                >
                  Mark as read
                </button>
              </div>
            </div>
          </li>
        </ul>

        <div v-else class="px-6 py-14 text-center">
          <h2 class="font-semibold text-stone-900">
            {{ activeFilter === 'unread' ? 'You’re all caught up' : 'No notifications yet' }}
          </h2>
          <p class="mt-1 text-sm text-stone-600">
            {{
              activeFilter === 'unread'
                ? 'Read notifications are available in All activity.'
                : isVendor
                  ? 'New incoming orders, payments, and customer messages will appear here in real time.'
                  : 'Order status updates and seller replies will appear here in real time.'
            }}
          </p>
        </div>

        <nav
          v-if="offset || hasMore"
          aria-label="Notification pages"
          class="flex justify-between border-t border-warm-200 p-4 text-sm font-semibold text-brand-700"
        >
          <button :disabled="loading || !offset" class="disabled:opacity-40" @click="offset -= 25">
            Previous
          </button>
          <button :disabled="loading || !hasMore" class="disabled:opacity-40" @click="offset += 25">
            Next
          </button>
        </nav>
      </div>
    </section>
  </NuxtLayout>
</template>
