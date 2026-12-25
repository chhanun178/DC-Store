<script setup lang="ts">
const props = defineProps<{ src?: string; initials: string; alt: string; accountIcon?: boolean; square?: boolean }>()
const emit = defineEmits<{ imageError: [] }>()
const failed = ref(false)

watch(() => props.src, () => { failed.value = false })

function onImageError() {
  failed.value = true
  emit('imageError')
}
</script>

<template>
  <div
    class="grid shrink-0 place-items-center overflow-hidden font-bold"
    :class="square ? 'rounded-lg bg-warm-100 text-warm-800' : ['rounded-full', accountIcon ? 'bg-brand-600 text-white' : 'bg-brand-100 text-brand-900']"
  >
    <img v-if="src && !failed" :src="src" :alt="alt" class="size-full object-cover" @error="onImageError">
    <span v-else aria-hidden="true">{{ initials }}</span>
  </div>
</template>
