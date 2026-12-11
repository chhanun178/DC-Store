<script setup lang="ts">
export type SettingsTabId =
  | 'storefront'
  | 'shipping'
  | 'booking'
  | 'notifications'
  | 'staff'

const props = defineProps<{
  activeTab: SettingsTabId
}>()

const emit = defineEmits<{
  'update:activeTab': [tab: SettingsTabId]
}>()

const tabs: Array<{ id: SettingsTabId; label: string }> = [
  { id: 'storefront', label: 'Storefront Profile' },
  { id: 'shipping', label: 'Shipping & Fulfillment' },
  { id: 'booking', label: 'Booking & Services' },
  { id: 'notifications', label: 'Notifications & Alerts' },
  { id: 'staff', label: 'Staff & Permissions' },
]
</script>

<template>
  <div class="bg-white rounded-2xl border border-warm-200/90 p-1.5 shadow-card overflow-x-auto no-scrollbar">
    <nav aria-label="Vendor settings sections" class="flex items-center gap-1 min-w-max">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        class="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap"
        :class="
          props.activeTab === tab.id
            ? 'bg-[#FFF6ED] text-[#D46213] border border-[#FED7AA] shadow-sm'
            : 'text-stone-600 hover:text-stone-900 hover:bg-warm-50 border border-transparent'
        "
        @click="emit('update:activeTab', tab.id)"
      >
        {{ tab.label }}
      </button>
    </nav>
  </div>
</template>
