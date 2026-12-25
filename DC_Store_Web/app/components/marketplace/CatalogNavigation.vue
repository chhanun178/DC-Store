<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'

const route = useRoute()
const search = ref('')
watch(() => route.query.search, (value) => {
  search.value = typeof value === 'string' ? value : ''
}, { immediate: true })

function submit() {
  search.value = search.value.trim()
  return navigateTo(search.value
    ? { path: '/marketplace', query: { search: search.value }, hash: '#catalog' }
    : { path: '/marketplace' })
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-4 gap-y-2 lg:gap-x-6">
    <form role="search" class="flex min-w-0 flex-[1_1_13rem] gap-1.5 rounded-full border border-warm-200 bg-warm-50 p-1" @submit.prevent="submit">
      <label for="marketplace-search" class="sr-only">Search the marketplace</label>
      <svg aria-hidden="true" class="ml-2.5 size-4 shrink-0 self-center text-stone-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 4 4" stroke-linecap="round" />
      </svg>
      <input
        id="marketplace-search"
        v-model="search"
        maxlength="160"
        type="search"
        placeholder="Search the marketplace"
        class="min-w-0 flex-1 rounded-full bg-transparent px-1.5 text-sm text-stone-900 placeholder:text-stone-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
      >
      <BaseButton type="submit" variant="primary" class="!min-h-8 !rounded-full !px-3 !py-1 !text-xs">Search</BaseButton>
    </form>
    <nav aria-label="Marketplace navigation" class="flex items-center gap-4 text-sm font-bold text-stone-700 lg:gap-6">
      <NuxtLink
        to="/marketplace?type=product#catalog"
        :aria-current="route.path === '/marketplace' && route.query.type === 'product' ? 'page' : undefined"
        class="whitespace-nowrap transition-colors hover:text-brand-700"
        :class="{ 'text-brand-600': route.path === '/marketplace' && route.query.type === 'product' }"
      >
        Products
      </NuxtLink>
      <NuxtLink
        to="/marketplace?type=service#catalog"
        :aria-current="route.path === '/marketplace' && route.query.type === 'service' ? 'page' : undefined"
        class="whitespace-nowrap transition-colors hover:text-brand-700"
        :class="{ 'text-brand-600': route.path === '/marketplace' && route.query.type === 'service' }"
      >
        Services
      </NuxtLink>
      <NuxtLink
        to="/favorites"
        :aria-current="route.path.startsWith('/favorites') ? 'page' : undefined"
        class="whitespace-nowrap transition-colors hover:text-brand-700"
        :class="{ 'text-brand-600': route.path.startsWith('/favorites') }"
      >
        Favorites
      </NuxtLink>
      <NuxtLink
        to="/cart"
        :aria-current="route.path.startsWith('/cart') ? 'page' : undefined"
        class="whitespace-nowrap transition-colors hover:text-brand-700"
        :class="{ 'text-brand-600': route.path.startsWith('/cart') }"
      >
        Cart
      </NuxtLink>
    </nav>
  </div>
</template>
