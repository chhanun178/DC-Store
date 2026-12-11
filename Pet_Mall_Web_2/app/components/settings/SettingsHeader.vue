<script setup lang="ts">
const emit = defineEmits<{
  saveChanges: []
}>()
</script>

<template>
  <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
    <!-- Left: Merchant Profile & Title -->
    <div class="flex items-center gap-4">
      <div class="relative w-14 h-14 shrink-0">
        <img
          src="https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?w=160&auto=format&fit=crop&q=80"
          alt="Velvet Paws Atelier & Apothecary"
          class="w-full h-full rounded-2xl object-cover ring-1 ring-warm-200/90 shadow-sm"
        />
        <span
          class="absolute -bottom-1 -right-1 w-5 h-5 bg-[#10B981] rounded-full flex items-center justify-center ring-2 ring-white text-white shadow-sm"
          title="Verified Merchant"
        >
          <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </span>
      </div>

      <div>
        <div class="flex flex-wrap items-center gap-2.5">
          <h1 class="text-2xl font-bold text-stone-900 tracking-tight">Vendor Settings</h1>
          <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFF4E5] text-[#D46213] border border-[#FED7AA] text-xs font-semibold">
            Stall #VP-892
          </span>
        </div>
        <p class="text-xs sm:text-sm text-stone-600 mt-0.5 font-medium">
          Customize your public storefront identity, operating hours, pet safety policies, and inquiry preferences.
        </p>
      </div>
    </div>

    <!-- Right: Preview Storefront & Save Changes -->
    <div class="flex flex-wrap items-center gap-2.5 shrink-0 self-start lg:self-center">
      <NuxtLink
        to="/vendors/velvet-paws"
        class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#D0E6FF] bg-white hover:bg-[#F0F7FF] text-[#1D68E2] text-sm font-bold transition-all shadow-sm"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          <path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
        </svg>
        <span>Preview Storefront</span>
      </NuxtLink>

      <button
        type="button"
        class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#9A3412] hover:bg-[#7C2D12] text-white text-sm font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
        @click="emit('saveChanges')"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
        </svg>
        <span>Save Changes</span>
      </button>
    </div>
  </div>
</template>
