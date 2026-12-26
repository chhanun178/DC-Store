<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'
import { useCustomerAvatar } from '~/composables/useCustomerAvatar'
import { useNotifications } from '~/composables/useNotifications'

const { owner, notice, load, resume } = useShopping()
const { watchAvatar } = useCustomerAvatar()
const { isVendor } = useAuth()
const { liveBanner, dismissLiveBanner } = useNotifications()
const route = useRoute()
const router = useRouter()

const bannerTarget = computed(() => {
  if (!liveBanner.value) return '/notifications'
  if (isVendor.value) return { path: '/orders', query: { q: liveBanner.value.orderNumber } }
  return `/profile/orders/${encodeURIComponent(liveBanner.value.orderId)}`
})

onMounted(() => {
  watchAvatar()
  let noticeTimer: ReturnType<typeof setTimeout> | undefined
  watch(notice, (value) => {
    clearTimeout(noticeTimer)
    if (value) {
      noticeTimer = setTimeout(() => {
        notice.value = ''
      }, 5000)
    }
  }, { immediate: true })
  watch(owner, () => { notice.value = ''; void load() }, { immediate: true })
  watch([owner, () => route.fullPath], async () => {
    if (owner.value && route.path === '/' && route.query.oauth === 'complete' && sessionStorage.getItem('pm.oauthReturn')) {
      const target = sessionStorage.getItem('pm.oauthReturn')
      sessionStorage.removeItem('pm.oauthReturn')
      await router.replace(safeRedirectPath(target))
    }
    await resume()
  }, { immediate: true })
})
</script>
<template>
  <div>
    <NuxtRouteAnnouncer />
    <!-- Live Real-Time Order Notification Toast -->
    <transition
      enter-active-class="transition ease-out duration-250"
      enter-from-class="-translate-y-2 opacity-0"
      leave-active-class="transition ease-in duration-150"
      leave-to-class="-translate-y-2 opacity-0"
    >
      <div
        v-if="liveBanner"
        role="status"
        aria-live="polite"
        class="fixed right-4 top-16 z-50 w-full max-w-sm rounded-2xl border border-brand-200 bg-white p-4 shadow-2xl"
      >
        <div class="flex items-start gap-3">
          <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 font-bold">
            🛍️
          </span>
          <div class="min-w-0 flex-1">
            <p class="text-sm font-bold text-stone-900">{{ liveBanner.title }}</p>
            <p class="mt-0.5 text-xs text-stone-600 leading-relaxed">{{ liveBanner.preview }}</p>
            <div class="mt-2 flex items-center gap-3 text-xs font-bold">
              <NuxtLink :to="bannerTarget" class="text-brand-700 hover:underline" @click="dismissLiveBanner">
                {{ isVendor ? 'Open Orders →' : 'View Order →' }}
              </NuxtLink>
              <NuxtLink to="/notifications" class="text-stone-500 hover:text-stone-800" @click="dismissLiveBanner">
                All Notifications
              </NuxtLink>
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss order alert"
            class="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            @click="dismissLiveBanner"
          >
            &#215;
          </button>
        </div>
      </div>
    </transition>

    <div
      v-if="notice"
      role="status"
      class="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-xl bg-stone-900 px-4 py-3 text-sm text-white"
    >
      {{ notice }} <button type="button" aria-label="Dismiss notification" @click="notice = ''">&#215;</button>
    </div>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>
