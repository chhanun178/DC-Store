<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'
import { useUnreadMessages } from '~/composables/chat/useMessages'
import { useCustomerAvatar } from '~/composables/useCustomerAvatar'

withDefaults(defineProps<{
  catalog?: boolean
  homeTo?: string
  responsiveNavigation?: boolean
  /** Span the full window width (dashboard app shell) instead of the centered 1600px container. */
  fluid?: boolean
}>(), { homeTo: '/' })

const mounted = ref(false)
onMounted(() => { mounted.value = true })

const {
  isAuthenticated,
  isVendor,
  isCustomer,
  displayName,
  initials,
  logout,
} = useAuth()
const { unread } = useUnreadMessages()
const { avatarUrl } = useCustomerAvatar()
</script>

<template>
  <header class="sticky top-0 z-40 box-border border-b border-warm-200/80 bg-white" :class="{ 'h-12': !responsiveNavigation }">
    <div
      class="mx-auto flex h-full items-center justify-between"
      :class="[
        fluid ? 'max-w-none px-4 md:px-6' : 'max-w-[1600px] px-4',
        { 'flex-wrap gap-x-4 gap-y-2 py-2 md:flex-nowrap': responsiveNavigation },
      ]"
    >
      <!-- Left: Logo -->
      <div class="flex shrink-0 items-center">
        <NuxtLink :to="homeTo" class="flex items-center gap-2 group">
          <div class="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-brand-500/10 flex items-center justify-center text-brand-600 font-bold group-hover:bg-brand-500 group-hover:text-white transition-colors">
            <svg class="w-4.5 h-4.5 sm:w-5 sm:h-5 fill-current" viewBox="0 0 24 24">
              <ellipse cx="8.5" cy="5" rx="2" ry="3"/>
              <ellipse cx="15.5" cy="5" rx="2" ry="3"/>
              <ellipse cx="4.5" cy="10" rx="2" ry="3"/>
              <ellipse cx="19.5" cy="10" rx="2" ry="3"/>
              <path d="M12 10.5c-3.3 0-6 2.3-6 5.5 0 2.2 1.8 4 4 4 1.2 0 1.5-.7 2-.7s.8.7 2 .7c2.2 0 4-1.8 4-4 0-3.2-2.7-5.5-6-5.5z"/>
            </svg>
          </div>
          <span class="text-lg sm:text-xl font-bold tracking-tight text-stone-900">Pet<span :class="catalog ? '' : 'text-brand-600'">{{ catalog ? ' Mall' : 'Mall' }}</span></span>
        </NuxtLink>
      </div>

      <div v-if="responsiveNavigation" class="order-last min-w-0 grow basis-full md:order-none md:basis-auto">
        <slot name="navigation" />
      </div>
      <slot v-else name="navigation" />

      <!-- Right Actions: Notifications & Auth Profile -->
      <div class="flex shrink-0 items-center gap-2.5 sm:gap-3">
        <NuxtLink v-if="mounted && (isCustomer || isVendor)" to="/notifications"
          class="relative rounded-full p-1.5 text-stone-600 hover:bg-stone-100"
          :aria-label="unread ? `Notifications, ${unread} unread messages` : 'Notifications'" title="Notifications">
          <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <path stroke-linejoin="round" stroke-linecap="round" d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Zm-8 12a2 2 0 0 0 4 0" />
          </svg>
          <span v-if="unread" class="absolute right-1 top-1 size-2 rounded-full bg-brand-600 ring-2 ring-white" />
        </NuxtLink>

        <!-- Authenticated State -->
        <div
          v-if="mounted && isAuthenticated"
          class="flex items-center gap-2.5 pl-2.5 sm:pl-3 border-l border-warm-200"
        >
          <NuxtLink
            v-if="isCustomer"
            to="/messages"
            class="relative p-1.5 rounded-full text-stone-500 hover:text-stone-800 hover:bg-stone-100 transition-colors"
            :aria-label="unread > 0 ? `Messages, ${unread} unread` : 'Messages'"
            title="Messages"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <span
              v-if="unread > 0"
              class="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-[#E53E3E] text-white text-[10px] font-bold leading-4 text-center ring-2 ring-white"
              aria-hidden="true"
            >{{ unread > 99 ? '99+' : unread }}</span>
          </NuxtLink>
          <NuxtLink
            to="/profile"
            class="flex items-center gap-2 group"
            aria-label="Account profile"
            :title="displayName"
          >
            <ProfileAvatar
              v-if="isCustomer"
              :src="avatarUrl"
              :initials="initials"
              alt=""
              account-icon
              class="size-8 text-xs ring-2 ring-warm-200 transition-all group-hover:ring-brand-500/40"
            />
            <div
              v-else
              class="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ring-2 ring-warm-200 transition-all"
              :class="
                isVendor
                  ? (catalog ? 'bg-[#9d4300] text-white group-hover:ring-[#9d4300]/40' : 'bg-[#1B6B52] text-white group-hover:ring-[#1B6B52]/40')
                  : 'bg-brand-600 text-white group-hover:ring-brand-500/40'
              "
            >
              {{ initials }}
            </div>
            <div class="hidden sm:flex flex-col leading-tight">
              <span class="text-xs font-semibold text-stone-900 max-w-[140px] truncate">
                {{ displayName }}
              </span>
              <span
                class="text-[10px] font-semibold uppercase tracking-wide"
                :class="isVendor ? 'text-[#1B6B52]' : 'text-brand-600'"
              >
                {{ isVendor ? 'Vendor' : 'Customer' }}
              </span>
            </div>
          </NuxtLink>

          <button
            type="button"
            class="text-xs font-medium text-stone-500 hover:text-stone-900 px-2.5 py-1 rounded-lg border border-warm-200 hover:bg-warm-50 transition-colors"
            @click="logout()"
          >
            Sign out
          </button>
        </div>

        <!-- Guest State -->
        <div
          v-else-if="mounted"
          class="flex items-center gap-2 pl-2.5 sm:pl-3 border-l border-warm-200"
        >
          <NuxtLink
            to="/auth/login"
            class="text-xs font-semibold text-stone-700 hover:text-stone-900 px-2.5 py-1.5 rounded-lg hover:bg-warm-50 transition-colors"
          >
            Sign in
          </NuxtLink>
          <NuxtLink
            to="/auth/register"
            class="text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 px-3 py-1.5 rounded-lg transition-colors"
          >
            Register
          </NuxtLink>
        </div>
      </div>
    </div>
  </header>
</template>
