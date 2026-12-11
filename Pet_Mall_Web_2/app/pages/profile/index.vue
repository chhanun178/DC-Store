<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'

definePageMeta({
  layout: false,
  middleware: ['auth'],
})

useHead({ title: 'Profile | PetMall' })

const { user, isVendor, isCustomer, displayName, initials, fetchCurrentUser, logout } = useAuth()
const ready = ref(false)

onMounted(async () => {
  ready.value = true
  if (isCustomer.value || !user.value) return
  try {
    await fetchCurrentUser()
  } catch {
    // Session expired; middleware or authorizedFetch will redirect
  }
})
</script>

<template>
  <NuxtLayout :name="isVendor ? 'default' : 'marketplace'">
    <ProfileCustomerProfile v-if="ready && isCustomer" />
    <div v-else-if="ready && user" v-reveal.group class="max-w-3xl space-y-6">
      <div class="bg-white rounded-2xl border border-warm-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div class="flex items-center gap-4">
          <div
            class="w-14 h-14 rounded-2xl flex items-center justify-center text-lg font-bold text-white shrink-0"
            :class="isVendor ? 'bg-[#1B6B52]' : 'bg-brand-600'"
          >
            {{ initials }}
          </div>
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h1 class="text-xl font-bold tracking-tight text-stone-900">
                {{ displayName }}
              </h1>
              <span
                class="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                :class="
                  isVendor
                    ? 'bg-[#1B6B52]/10 text-[#1B6B52]'
                    : 'bg-brand-50 text-brand-600'
                "
              >
                {{ user?.role }}
              </span>
            </div>
            <p class="text-sm text-stone-500 mt-0.5">{{ user?.email }}</p>
          </div>
        </div>

        <button
          type="button"
          class="h-10 px-4 rounded-xl border border-warm-200 text-xs font-semibold text-stone-700 hover:bg-warm-50 transition-colors self-start sm:self-center"
          @click="logout()"
        >
          Sign out
        </button>
      </div>

      <!-- Vendor Details -->
      <div
        v-if="user?.vendorProfile"
        class="bg-white rounded-2xl border border-warm-200 p-6 grid grid-cols-1 sm:grid-cols-2 gap-4"
      >
        <div>
          <p class="text-xs font-medium text-stone-500">Store Name</p>
          <p class="text-sm font-semibold text-stone-900 mt-1">
            {{ user.vendorProfile.storeName }}
          </p>
        </div>
        <div>
          <p class="text-xs font-medium text-stone-500">Owner Name</p>
          <p class="text-sm font-semibold text-stone-900 mt-1">
            {{ user.vendorProfile.ownerName }}
          </p>
        </div>
        <div>
          <p class="text-xs font-medium text-stone-500">Category</p>
          <p class="text-sm font-semibold text-stone-900 mt-1">
            {{ user.vendorProfile.businessCategory }}
          </p>
        </div>
        <div>
          <p class="text-xs font-medium text-stone-500">Partner Status</p>
          <p class="text-sm font-semibold text-[#1B6B52] mt-1">
            {{ user.vendorProfile.vendorStatus }} • {{ user.vendorProfile.taxOrLicenseId }}
          </p>
        </div>
      </div>
    </div>
    <p v-else role="status" class="mx-auto max-w-[960px] rounded-xl border border-warm-200 bg-white p-5 text-sm text-stone-600">
      Loading your profile…
    </p>
  </NuxtLayout>
</template>
