<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'
import { useCustomerAvatar } from '~/composables/useCustomerAvatar'
import { useCustomerData } from '~/composables/useCustomerData'
import type { CustomerProfileData, ProfileEditor, ProfileEditResult } from '~/types/customer-profile'
import { formatProfileDate, PROFILE_API } from '~/utils/customerProfile'
import { apiErrorMessage } from '~/utils/shoppingApi'

const { authorizedFetch, initials, user, isAuthenticated, updateCustomerDetails, logout } = useAuth()
const { avatarUrl, refreshAvatar } = useCustomerAvatar()
const { data, error, loading, load } = useCustomerData<CustomerProfileData>(PROFILE_API, 'Your profile could not be loaded.')
const editor = ref<ProfileEditor>()
const notice = ref('')
const addressError = ref('')
const changingDefault = ref(false)
const loggingOut = ref(false)

async function handleLogout() {
  if (loggingOut.value) return
  loggingOut.value = true
  try {
    await logout()
  } finally {
    loggingOut.value = false
  }
}

watch(() => user.value?.id, () => {
  editor.value = undefined
  notice.value = ''
  addressError.value = ''
})

function openEditor(next: ProfileEditor) {
  notice.value = ''
  addressError.value = ''
  editor.value = next
}

function applyEdit(result: ProfileEditResult) {
  if (!data.value || !user.value) return

  if (result.kind === 'profile') {
    const photoChanged = data.value.profile.avatarVersion !== result.value.avatarVersion
    data.value.profile = result.value
    updateCustomerDetails(user.value.id, result.value.fullName, result.value.phone)
    if (photoChanged) refreshAvatar()
    notice.value = 'Profile saved.'
  } else if (result.kind === 'pet') {
    const index = data.value.pets.findIndex(pet => pet.id === result.value.id)
    if (index === -1) data.value.pets.push(result.value)
    else data.value.pets[index] = result.value
    notice.value = 'Pet saved.'
  } else {
    const index = data.value.addresses.findIndex(address => address.id === result.value.id)
    if (index === -1) data.value.addresses.push(result.value)
    else data.value.addresses[index] = result.value
    notice.value = 'Address saved.'
  }
}

async function setDefault(id: string) {
  const owner = user.value?.id
  if (!owner || changingDefault.value) return

  changingDefault.value = true
  notice.value = ''
  addressError.value = ''
  try {
    await authorizedFetch(`${PROFILE_API}/addresses/${id}/default`, { method: 'PATCH' })
    if (!data.value || user.value?.id !== owner) return
    data.value.addresses = data.value.addresses
      .map(address => ({ ...address, isDefault: address.id === id }))
    notice.value = 'Default address updated.'
  } catch (cause: unknown) {
    if (!isAuthenticated.value) {
      await navigateTo({ path: '/auth/login', query: { redirect: '/profile' } })
    } else if (user.value?.id === owner) {
      addressError.value = apiErrorMessage(cause, 'The default address could not be updated.')
    }
  } finally {
    changingDefault.value = false
  }
}

const sortedAddresses = computed(() => [...(data.value?.addresses ?? [])]
  .sort((a, b) => Number(b.isDefault) - Number(a.isDefault)))
</script>

<template>
  <div class="mx-auto max-w-[960px] space-y-6 pb-4 pt-2 sm:space-y-7 sm:pb-7 sm:pt-4">
 <p v-if="loading" role="status" class="rounded-xl bg-white shadow-card p-5 text-sm text-stone-600">
      Loading your profile…
    </p>
 <div v-else-if="error" role="alert" class="rounded-xl bg-white shadow-card p-5">
      <h1 class="text-lg font-bold">Your Profile</h1>
      <p class="my-2 text-sm text-red-700">{{ error }}</p>
      <UiBaseButton @click="load">Try again</UiBaseButton>
    </div>

    <template v-else-if="data">
 <section v-reveal aria-labelledby="customer-name" class="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white shadow-card p-4 sm:p-6">
        <div class="flex min-w-0 items-center gap-4">
          <ProfileAvatar :src="avatarUrl" :initials="initials" alt="Profile photo" class="size-14 text-xl sm:size-[72px]" />
          <div class="min-w-0">
            <h1 id="customer-name" class="break-words text-xl font-bold tracking-tight text-petdark sm:text-2xl">{{ data.profile.fullName }}</h1>
            <p class="break-all text-sm text-stone-600">{{ data.profile.email }}</p>
            <div class="mt-1 flex flex-wrap gap-x-3 text-xs text-stone-600">
              <p v-if="data.profile.joinedAt">
                Member since <time :datetime="data.profile.joinedAt">{{ formatProfileDate(data.profile.joinedAt, { month: 'long', year: 'numeric' }) }}</time>
              </p>
              <p v-if="user?.customerProfile" class="font-semibold text-brand-800">{{ user.customerProfile.loyaltyPoints }} PawPoints</p>
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <UiBaseButton @click="openEditor({ kind: 'profile', value: data.profile })">
            <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M16 4l4 4M4 20l4.5-.9L21 6.6 17.4 3 4.9 15.5 4 20Z" />
            </svg>
            Edit Profile
          </UiBaseButton>
          <UiBaseButton :disabled="loggingOut" @click="handleLogout">
            <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
            </svg>
            {{ loggingOut ? 'Logging out…' : 'Log out' }}
          </UiBaseButton>
        </div>
      </section>

      <p v-if="notice" role="status" class="motion-safe:animate-reveal-up rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800">
        {{ notice }}
      </p>

      <section v-reveal aria-labelledby="my-pets">
        <div class="mb-2 flex items-center justify-between gap-3">
          <h2 id="my-pets" class="text-base font-bold text-petdark">My Pets</h2>
          <button type="button" class="min-h-9 rounded-lg bg-brand-100 px-3 text-xs font-bold text-brand-900 hover:bg-brand-200 focus-visible:outline-brand-700" @click="openEditor({ kind: 'pet' })">
            <span aria-hidden="true">+</span> Add Pet
          </button>
        </div>
        <ul v-if="data.pets.length" v-reveal.group class="grid gap-3 sm:grid-cols-2">
          <li v-for="pet in data.pets" :key="pet.id" class="min-w-0">
            <ProfilePetCard :pet="pet" @edit="photoUrl => openEditor({ kind: 'pet', value: pet, photoUrl })" />
          </li>
        </ul>
 <p v-else class="rounded-xl bg-white shadow-card px-4 py-4 text-sm text-stone-600">You haven’t added any pets yet.</p>
      </section>

      <section v-reveal aria-labelledby="auto-refills">
        <h2 id="auto-refills" class="mb-2 text-base font-bold text-petdark">Active Auto-Refills</h2>
 <p class="rounded-xl bg-white shadow-card px-4 py-4 text-sm text-stone-600">Auto-refills are currently unavailable on DC Store.</p>
      </section>

      <section v-reveal aria-labelledby="recent-orders">
        <div class="mb-2 flex items-center justify-between gap-3">
          <h2 id="recent-orders" class="text-base font-bold text-petdark">Recent Orders</h2>
          <NuxtLink to="/profile/orders" class="rounded py-2 text-xs font-bold text-brand-800 hover:underline focus-visible:outline-brand-700">View All</NuxtLink>
        </div>
        <ProfileOrderList v-if="data.recentOrders.length" :orders="data.recentOrders" />
 <p v-else class="rounded-xl bg-white shadow-card px-4 py-4 text-sm text-stone-600">You have no orders yet.</p>
      </section>

      <div v-reveal.group class="grid items-start gap-4 md:grid-cols-2">
 <section aria-labelledby="saved-addresses" class="min-w-0 rounded-xl bg-white shadow-card p-4">
          <div class="mb-2 flex items-center justify-between gap-3">
            <h2 id="saved-addresses" class="text-base font-bold text-petdark">Saved Addresses</h2>
            <button type="button" aria-label="Add address" class="shrink-0 rounded py-2 text-xs font-bold text-brand-800 hover:underline focus-visible:outline-brand-700" @click="openEditor({ kind: 'address' })">
              + Add
            </button>
          </div>
          <p v-if="addressError" class="mb-2 text-sm text-red-700" role="alert">{{ addressError }}</p>
          <ul v-if="sortedAddresses.length" class="space-y-2">
            <li v-for="address in sortedAddresses" :key="address.id" class="rounded-lg border border-warm-200 bg-[#F5F5F7] p-3" :aria-label="address.label">
              <div class="flex items-start justify-between gap-2">
                <p class="min-w-0 break-words text-sm font-bold">{{ address.label }}</p>
                <span v-if="address.isDefault" class="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-900">Default</span>
              </div>
              <address class="mt-1 break-words text-sm not-italic text-stone-600">
                {{ address.recipient }}<br>
                {{ address.line1 }}<br>
                <template v-if="address.line2">{{ address.line2 }}<br></template>
                {{ [address.city, address.region, address.postalCode].filter(Boolean).join(', ') }}<br>
                {{ address.country }}
              </address>
              <div class="mt-2 flex flex-wrap gap-x-4">
                <button type="button" :aria-label="`Edit ${address.label} address`" :disabled="changingDefault" class="rounded py-1.5 text-xs font-bold text-brand-800 enabled:hover:underline disabled:opacity-60" @click="openEditor({ kind: 'address', value: address })">Edit</button>
                <button v-if="!address.isDefault" type="button" :aria-label="`Set ${address.label} as default`" :disabled="changingDefault" class="rounded py-1.5 text-xs font-bold text-brand-800 enabled:hover:underline disabled:opacity-60" @click="setDefault(address.id)">Set as default</button>
              </div>
            </li>
          </ul>
          <p v-else class="rounded-lg border border-warm-200 bg-[#F5F5F7] p-3 text-sm text-stone-600">You haven’t saved any addresses yet.</p>
        </section>

 <section aria-labelledby="payment-methods" class="min-w-0 rounded-xl bg-white shadow-card p-4">
          <h2 id="payment-methods" class="mb-2 py-2 text-base font-bold leading-4 text-petdark">Payment Methods</h2>
          <p class="rounded-lg border border-warm-200 bg-[#F5F5F7] p-3 text-sm text-stone-600">Saved payment methods are currently unavailable on DC Store.</p>
        </section>
      </div>

      <ProfileEditor
        v-if="editor"
        :editor="editor"
        :photo-url="editor.kind === 'pet' ? editor.photoUrl : avatarUrl"
        @close="editor = undefined"
        @saved="applyEdit"
      />
    </template>
  </div>
</template>