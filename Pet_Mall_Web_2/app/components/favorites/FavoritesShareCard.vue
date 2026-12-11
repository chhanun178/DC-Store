<script setup lang="ts">
// Frontend-only share UI: no real link is generated and no permissions are stored.
import { useStorefrontToast } from '~/composables/cart/useCart'
import { useFavorites } from '~/composables/favorites/useFavorites'

const { isPrivate } = useFavorites()
const { showToast } = useStorefrontToast()

function copyLink() {
  if (isPrivate.value) {
    showToast('Turn off Private Wishlist to share it')
    return
  }
  showToast('Wishlist link copied (preview — sharing isn\'t live yet)')
}
</script>

<template>
  <section class="overflow-hidden rounded-2xl border border-[#f1dcd3] bg-gradient-to-br from-white to-[#fbefe9] p-5 sm:p-6" aria-labelledby="share-title">
    <div class="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
      <div class="flex items-start gap-4">
        <span class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/30">
          <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>
        </span>
        <div>
          <h2 id="share-title" class="text-base font-bold text-[#141b2b]">Share Wishlist with Co-Parents or Sitters</h2>
          <p class="mt-1 max-w-xl text-xs leading-relaxed text-stone-500">
            Let a partner, family member or pet sitter see what your pets need, so nobody buys the same paw balm twice.
          </p>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2.5">
          <UiBaseToggle v-model="isPrivate" aria-label="Private Wishlist" />
          <span class="text-xs font-semibold text-stone-700">Private Wishlist</span>
        </div>
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-brand-700 aria-disabled:bg-stone-300"
          :aria-disabled="isPrivate"
          @click="copyLink"
        >
          <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
          Copy Wishlist Link
        </button>
      </div>
    </div>
  </section>
</template>
