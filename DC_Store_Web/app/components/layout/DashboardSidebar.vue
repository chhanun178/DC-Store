<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'
import { useUnreadMessages } from '~/composables/chat/useMessages'
import { useNotifications } from '~/composables/useNotifications'

const props = defineProps<{ storefrontLink?: string }>()

const route = useRoute()
const { unread } = useUnreadMessages()
const { unreadOrders } = useNotifications()
const { isCustomer, user } = useAuth()

const resolvedStorefrontLink = computed(() => {
  if (props.storefrontLink) return props.storefrontLink
  const slug = user.value?.vendorProfile?.storeSlug
  return slug ? `/vendors/${slug}` : '/marketplace'
})

// Customers have their own inbox; /chat is the vendor workspace.
const messagesPath = computed(() => (isCustomer.value ? '/messages' : '/chat'))

interface NavItem {
  label: string
  to: string
  /** SVG path data (24×24, stroked). */
  icon: string[]
  badge?: number
}

const items = computed<NavItem[]>(() => [
  {
    label: 'Dashboard',
    to: '/vendor/dashboard',
    icon: ['M4.5 3h4A1.5 1.5 0 0110 4.5v4A1.5 1.5 0 018.5 10h-4A1.5 1.5 0 013 8.5v-4A1.5 1.5 0 014.5 3zm11 0h4A1.5 1.5 0 0121 4.5v4a1.5 1.5 0 01-1.5 1.5h-4A1.5 1.5 0 0114 8.5v-4A1.5 1.5 0 0115.5 3zm0 11h4a1.5 1.5 0 011.5 1.5v4a1.5 1.5 0 01-1.5 1.5h-4a1.5 1.5 0 01-1.5-1.5v-4a1.5 1.5 0 011.5-1.5zm-11 0h4a1.5 1.5 0 011.5 1.5v4A1.5 1.5 0 018.5 21h-4A1.5 1.5 0 013 19.5v-4A1.5 1.5 0 014.5 14z'],
  },
  { label: 'Products', to: '/products', icon: ['M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4'] },
  { label: 'Sales', to: '/sales', icon: ['M13 7h8m0 0v8m0-8l-8 8-4-4-6 6'] },
  {
    label: 'Messages',
    to: messagesPath.value,
    icon: ['M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z'],
    badge: unread.value,
  },
  {
    label: 'Orders',
    to: '/orders',
    icon: ['M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z'],
    badge: unreadOrders.value,
  },
  {
    label: 'Analytics',
    to: '/analytics',
    icon: ['M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z'],
  },
  { label: 'Payouts', to: '/payouts', icon: ['M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z'] },
  {
    label: 'Settings',
    to: '/settings',
    icon: [
      'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z',
      'M15 12a3 3 0 11-6 0 3 3 0 016 0z',
    ],
  },
])

const isActive = (to: string) => route.path === to || route.path.startsWith(to + '/')
</script>

<template>
  <aside
    class="hidden md:flex w-64 shrink-0 flex-col sticky top-12 self-start h-[calc(100dvh-3rem)] overflow-y-auto no-scrollbar bg-white border-r border-warm-200/80 px-3 py-6 select-none"
    aria-label="Merchant navigation"
  >
    <p class="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-stone-400">Menu</p>

    <nav class="flex flex-col gap-1">
      <NuxtLink
        v-for="item in items"
        :key="item.label"
        :to="item.to"
        :aria-current="isActive(item.to) ? 'page' : undefined"
        class="group relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm transition-colors"
        :class="isActive(item.to)
          ? 'bg-[#CAF0F8] text-[#0077B6] font-bold'
          : 'text-stone-600 font-semibold hover:bg-warm-50 hover:text-stone-900'"
      >
        <svg
          class="h-5 w-5 shrink-0 transition-colors"
          :class="isActive(item.to) ? 'text-[#0077B6]' : 'text-stone-400 group-hover:text-stone-600'"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path v-for="(d, i) in item.icon" :key="i" :d="d" />
        </svg>
        <span class="flex-1 truncate">{{ item.label }}</span>
        <span
          v-if="item.badge"
          class="min-w-5 h-5 px-1.5 rounded-full bg-[#E53E3E] text-white text-[11px] font-bold flex items-center justify-center"
        >
          <span class="sr-only">Unread messages: </span>{{ item.badge > 99 ? '99+' : item.badge }}
        </span>
      </NuxtLink>
    </nav>

    <!-- Bottom: Storefront Profile Link -->
    <div class="mt-auto pt-6">
      <NuxtLink
        :to="resolvedStorefrontLink"
        class="group flex items-center gap-3 rounded-2xl border border-[#90E0EF] bg-[#CAF0F8] px-3 py-3 text-[#0077B6] transition-colors hover:bg-[#90E0EF]"
      >
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-[#90E0EF]">
          <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
        </span>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-xs font-bold">Storefront Profile</span>
          <span class="block truncate text-[11px] font-medium text-[#0077B6]/70">Public shop page</span>
        </span>
        <svg class="h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
        </svg>
      </NuxtLink>
    </div>
  </aside>
</template>
