<script setup lang="ts">
definePageMeta({ layout: 'marketplace', middleware: ['customer-only'] })

useSeoMeta({
  title: 'Messages | DC Store',
  description: 'Your conversations with DC Store sellers.',
  robots: 'noindex',
})
</script>

<template>
  <div class="space-y-4 sm:space-y-5">
    <div v-reveal="'text'">
      <h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">Messages</h1>
      <p class="mt-1 text-sm text-stone-600 max-sm:hidden">Questions and replies between you and the shops you buy from.</p>
    </div>

    <ChatWorkspace v-reveal="'fade'" accent="customer" height-class="md:h-[calc(100dvh-15rem)]">
      <template #empty>
        <p class="text-sm font-bold text-stone-700">No messages yet</p>
        <p class="text-xs text-stone-500">Open any product and choose “Message seller” to ask a question.</p>
        <NuxtLink to="/marketplace" class="mt-2 inline-block text-sm font-semibold text-brand-700 hover:underline">
          Browse the marketplace
        </NuxtLink>
      </template>
    </ChatWorkspace>
  </div>
</template>