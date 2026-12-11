<script setup lang="ts">
import { useCustomerData } from '~/composables/useCustomerData'
import type { CustomerOrderPage } from '~/types/customer-profile'
import { CUSTOMER_ORDERS_API } from '~/utils/customerProfile'

definePageMeta({ layout: 'marketplace', middleware: ['customer-only'] })
useHead({ title: 'Order History | PetMall' })

const route = useRoute()
const page = computed(() => {
  const value = Number(route.query.page)
  return Number.isInteger(value) && value >= 1 && value <= 100_000 ? value : 1
})
const { data, error, loading, load } = useCustomerData<CustomerOrderPage>(
  () => `${CUSTOMER_ORDERS_API}?page=${page.value}`, 'Your orders could not be loaded.',
)
</script>

<template>
  <div class="mx-auto max-w-[960px] space-y-4 py-3">
    <NuxtLink v-reveal="'fade'" to="/profile" class="text-sm font-bold text-brand-800 hover:underline">← Profile</NuxtLink>
    <h1 v-reveal="'text'" class="text-2xl font-bold tracking-tight text-petdark">Order History</h1>
    <p v-if="loading" role="status" class="rounded-xl border border-warm-200 bg-white p-4 text-sm text-stone-600">Loading your orders…</p>
    <div v-else-if="error" role="alert" class="rounded-xl border border-warm-200 bg-white p-4 text-sm">
      <p class="mb-2 text-red-700">{{ error }}</p>
      <UiBaseButton @click="load">Try again</UiBaseButton>
    </div>
    <template v-else-if="data">
      <ProfileOrderList v-if="data.orders.length" v-reveal.group :orders="data.orders" />
      <p v-else v-reveal class="rounded-xl border border-warm-200 bg-white p-4 text-sm text-stone-600">
        {{ page === 1 ? 'You have no orders yet.' : 'There are no orders on this page.' }}
      </p>
      <nav v-if="page > 1 || data.hasMore" v-reveal="'fade'" aria-label="Order history pages" class="flex flex-wrap items-center justify-between gap-4 text-sm">
        <NuxtLink v-if="page > 1" :to="{ query: page > 2 ? { page: page - 1 } : {} }" class="font-bold text-brand-800 hover:underline">Previous page</NuxtLink>
        <span class="text-stone-600">Page {{ page }}</span>
        <NuxtLink v-if="data.hasMore && page < 100_000" :to="{ query: { page: page + 1 } }" class="font-bold text-brand-800 hover:underline">Next page</NuxtLink>
      </nav>
    </template>
  </div>
</template>
