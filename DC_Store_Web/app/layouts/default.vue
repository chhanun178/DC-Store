<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'
import { useProducts } from '~/composables/useProducts'

const { toastMessage } = useProducts()
const { isVendor, user, logout } = useAuth()
const route = useRoute()
// Auth is restored client-side only, so decide after mount to keep the server
// and client markup identical (avoids hydration mismatches).
const mounted = ref(false)
onMounted(() => { mounted.value = true })
const desktopOnly = computed(() => mounted.value && isVendor.value && route.meta.mobileVendor !== true)
</script>

<template>
  <div v-if="mounted && (isVendor || user?.role === 'ADMIN')" class="min-h-screen flex flex-col bg-warm-50 text-stone-800 font-sans selection:bg-brand-500 selection:text-white">
    <!-- Top Global Header -->
    <LayoutAppHeader home-to="/vendor/dashboard" fluid />

    <!-- Vendor Desktop-Only Guard on Mobile/Tablet (<1024px) -->
    <div v-if="desktopOnly" class="lg:hidden flex-1 flex items-center justify-center p-4">
      <div class="w-full max-w-md">
        <AuthVendorDesktopNotice show-sign-out @sign-out="logout()" />
      </div>
    </div>

    <!-- Main App Body with Sidebar & Content -->
    <div
      class="flex-1 w-full relative items-start"
      :class="desktopOnly ? 'hidden lg:flex' : 'flex'"
    >
      <!-- Left Navigation Sidebar -->
      <LayoutDashboardSidebar />

      <!-- Main Page Content -->
      <div class="min-w-0 flex-1">
        <main class="px-4 py-6 md:px-8 md:py-8">
          <div class="mx-auto w-full max-w-[1600px]">
            <slot />
          </div>
        </main>
      </div>
    </div>

    <!-- Dark Footer -->
    <LayoutAppFooter />

    <!-- Global Success Toast Notification -->
    <transition
      enter-active-class="transform transition ease-out duration-300"
      enter-from-class="translate-y-2 opacity-0 sm:translate-y-0 sm:translate-x-2"
      enter-to-class="translate-y-0 opacity-100 sm:translate-x-0"
      leave-active-class="transition ease-in duration-200"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="toastMessage"
        role="status"
        class="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl bg-stone-900 text-white shadow-xl border border-stone-800 text-sm font-medium"
      >
        <div class="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
          ✓
        </div>
        <span>{{ toastMessage }}</span>
      </div>
    </transition>
  </div>
</template>
