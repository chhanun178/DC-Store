<script setup lang="ts">
const props = defineProps<{
  src: string | null
  alt: string
  eager?: boolean
  contain?: boolean
}>()

const failedImage = ref<string | null>(null)
const image = ref<HTMLImageElement>()

onMounted(() => {
  // A server-rendered image can finish loading before Vue attaches the error handler.
  if (image.value?.complete && image.value.naturalWidth === 0) {
    failedImage.value = props.src
  }
})
</script>

<template>
  <div class="relative grid place-items-center overflow-hidden bg-warm-100">
    <img
      v-if="src && failedImage !== src"
      :key="src"
      ref="image"
      :src="src"
      :alt="alt"
      :loading="eager ? 'eager' : 'lazy'"
      class="absolute inset-0 h-full w-full"
      :class="contain ? 'object-contain' : 'object-cover'"
      @error="failedImage = src"
    >
    <div v-else class="grid justify-items-center gap-2 px-3 text-center text-sm text-stone-600">
      <svg aria-hidden="true" class="size-8 text-warm-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="8.5" cy="9" r="1.5" />
        <path d="m5 18 5-5 3 3 3-4 3 4" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <span>No image available</span>
    </div>
  </div>
</template>
