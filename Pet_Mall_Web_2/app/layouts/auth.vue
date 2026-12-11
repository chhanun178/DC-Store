<script setup lang="ts">
// Pages with `fitViewport: true` in definePageMeta are laid out to fit the
// screen exactly: the document itself can't scroll in either direction.
const route = useRoute()
const fitViewport = computed(() => route.meta.fitViewport === true)

useHead(() => ({
  htmlAttrs: { class: fitViewport.value ? 'overflow-hidden overscroll-none' : undefined },
  bodyAttrs: { class: fitViewport.value ? 'overflow-hidden overscroll-none' : undefined },
}))
</script>

<template>
  <div
    class="bg-warm-50 text-stone-800 font-sans antialiased flex flex-col overflow-x-hidden"
    :class="fitViewport ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh]'"
  >
    <slot />
  </div>
</template>
