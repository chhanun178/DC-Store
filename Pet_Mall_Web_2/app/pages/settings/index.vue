<script setup lang="ts">
definePageMeta({ middleware: ['vendor-only'] })
import { ref } from 'vue'
import SettingsHeader from '~/components/settings/SettingsHeader.vue'
import SettingsTabs, { type SettingsTabId } from '~/components/settings/SettingsTabs.vue'
import SettingsStorefrontTab from '~/components/settings/SettingsStorefrontTab.vue'
import SettingsSecondaryTab from '~/components/settings/SettingsSecondaryTab.vue'
import { useProducts } from '~/composables/useProducts'

useHead({
  title: 'Vendor Settings • Velvet Paws Atelier | Pet Mall',
  meta: [{ name: 'description', content: 'Configure your Pet Mall vendor storefront profile, operating hours, policies, and notifications.' }],
})

const { showToast } = useProducts()
const activeTab = ref<SettingsTabId>('storefront')

const handleSaveChanges = () => {
  showToast('Vendor storefront settings saved (static UI preview).')
}
</script>

<template>
  <div class="space-y-6">
    <!-- Top Settings Header -->
    <SettingsHeader v-reveal @save-changes="handleSaveChanges" />

    <!-- Navigation Tabs -->
    <SettingsTabs v-reveal v-model:active-tab="activeTab" />

    <!-- Active Tab Content -->
    <SettingsStorefrontTab v-if="activeTab === 'storefront'" class="motion-safe:animate-reveal-up" />
    <SettingsSecondaryTab v-else :key="activeTab" :tab="activeTab" class="motion-safe:animate-reveal-up" />
  </div>
</template>
