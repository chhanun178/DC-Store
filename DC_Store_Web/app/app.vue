<script setup lang="ts">
import { useCustomerAvatar } from '~/composables/useCustomerAvatar'

const { owner, notice, load, resume } = useShopping()
const { watchAvatar } = useCustomerAvatar()
const route = useRoute()
const router = useRouter()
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
    <div v-if="notice" role="status"
      class="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-xl bg-stone-900 px-4 py-3 text-sm text-white">
      {{ notice }} <button type="button" aria-label="Dismiss notification" @click="notice = ''">&#215;</button>
    </div>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>
