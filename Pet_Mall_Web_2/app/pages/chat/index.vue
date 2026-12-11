<script setup lang="ts">
definePageMeta({ middleware: ['vendor-only'] })

useHead({
  title: 'Customer Messages | Pet Mall',
  meta: [{ name: 'description', content: 'Reply to customer questions about your products and services.' }],
})

const quickReplies = [
  'Thanks for reaching out! Let me check that for you.',
  'Yes, this item is in stock and ready to ship.',
  'Happy to help — could you share your pet’s age and breed?',
]
</script>

<template>
  <div class="space-y-6">
    <div v-reveal="'text'" class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-stone-900 tracking-tight">Customer Messages</h1>
        <p class="text-xs sm:text-sm text-stone-500 mt-0.5">
          Answer product questions and order inquiries from shoppers.
        </p>
      </div>
    </div>

    <ChatWorkspace v-reveal="'fade'" accent="vendor" :quick-replies="quickReplies" height-class="md:h-[calc(100dvh-12.5rem)]">
      <template #empty>
        <p class="text-sm font-bold text-stone-700">No customer messages yet</p>
        <p class="text-xs text-stone-500">When a shopper messages you from a product page, it shows up here.</p>
      </template>
    </ChatWorkspace>
  </div>
</template>
