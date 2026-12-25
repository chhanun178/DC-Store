<script setup lang="ts">
// Image with a soft branded fallback so a failed remote photo never shows a broken icon.
const props = defineProps<{
  src: string
  alt: string
  eager?: boolean
}>()

const failed = ref(false)
const img = ref<HTMLImageElement>()

watch(() => props.src, () => { failed.value = false })

onMounted(() => {
  // A server-rendered image may fail before Vue attaches the error listener.
  if (img.value?.complete && img.value.naturalWidth === 0) failed.value = true
})
</script>

<template>
  <div class="relative overflow-hidden bg-[#f6ebe7]">
    <img
      v-if="src && !failed"
      ref="img"
      :src="src"
      :alt="alt"
      :loading="eager ? 'eager' : 'lazy'"
      decoding="async"
      class="absolute inset-0 h-full w-full object-cover"
      @error="failed = true"
    >
    <div v-else class="absolute inset-0 grid place-items-center text-brand-300" role="img" :aria-label="alt">
      <svg class="h-1/3 max-h-10 w-1/3 max-w-10 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <ellipse cx="8.5" cy="5" rx="2" ry="3" />
        <ellipse cx="15.5" cy="5" rx="2" ry="3" />
        <ellipse cx="4.5" cy="10" rx="2" ry="3" />
        <ellipse cx="19.5" cy="10" rx="2" ry="3" />
        <path d="M12 10.5c-3.3 0-6 2.3-6 5.5 0 2.2 1.8 4 4 4 1.2 0 1.5-.7 2-.7s.8.7 2 .7c2.2 0 4-1.8 4-4 0-3.2-2.7-5.5-6-5.5z" />
      </svg>
    </div>
  </div>
</template>
