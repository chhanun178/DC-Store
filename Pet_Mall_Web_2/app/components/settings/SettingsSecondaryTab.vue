<script setup lang="ts">
import { ref } from 'vue'
import BaseToggle from '~/components/ui/BaseToggle.vue'
import type { SettingsTabId } from '~/components/settings/SettingsTabs.vue'

const props = defineProps<{
  tab: Exclude<SettingsTabId, 'storefront'>
}>()

const freeShippingEnabled = ref(true)
const localPickupEnabled = ref(true)
const autoConfirmBookings = ref(false)
const quietZoneRequired = ref(true)
const emailOrderAlerts = ref(true)
const dailyDigest = ref(true)
</script>

<template>
  <!-- Shipping & Fulfillment -->
  <div v-if="props.tab === 'shipping'" class="bg-white rounded-2xl border border-warm-200/90 p-6 shadow-card space-y-5">
    <div>
      <h2 class="text-lg font-bold text-stone-900">Shipping &amp; Fulfillment</h2>
      <p class="text-xs sm:text-sm text-stone-500 mt-0.5">
        Configure parcel carriers, free-shipping thresholds, and in-mall pickup availability.
      </p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div class="p-4 rounded-xl bg-warm-50/70 border border-warm-200/80 flex items-start justify-between gap-3">
        <div>
          <div class="text-sm font-bold text-stone-900">Free Shipping Threshold ($45+)</div>
          <p class="text-xs text-stone-500 mt-0.5">Automatically waive standard ground shipping on qualifying baskets.</p>
        </div>
        <BaseToggle v-model="freeShippingEnabled" />
      </div>

      <div class="p-4 rounded-xl bg-warm-50/70 border border-warm-200/80 flex items-start justify-between gap-3">
        <div>
          <div class="text-sm font-bold text-stone-900">Stall #VP-892 Local Pickup</div>
          <p class="text-xs text-stone-500 mt-0.5">Allow local pet parents to collect parcels within 2 hours of order placement.</p>
        </div>
        <BaseToggle v-model="localPickupEnabled" />
      </div>
    </div>
  </div>

  <!-- Booking & Services -->
  <div v-else-if="props.tab === 'booking'" class="bg-white rounded-2xl border border-warm-200/90 p-6 shadow-card space-y-5">
    <div>
      <h2 class="text-lg font-bold text-stone-900">Booking &amp; Services</h2>
      <p class="text-xs sm:text-sm text-stone-500 mt-0.5">
        Manage holistic consultation durations, buffer intervals, and quiet-zone suite rules.
      </p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div class="p-4 rounded-xl bg-warm-50/70 border border-warm-200/80 flex items-start justify-between gap-3">
        <div>
          <div class="text-sm font-bold text-stone-900">Auto-Confirm Returning Clients</div>
          <p class="text-xs text-stone-500 mt-0.5">Approve appointments automatically when pet allergy profiles are verified.</p>
        </div>
        <BaseToggle v-model="autoConfirmBookings" />
      </div>

      <div class="p-4 rounded-xl bg-warm-50/70 border border-warm-200/80 flex items-start justify-between gap-3">
        <div>
          <div class="text-sm font-bold text-stone-900">Feline Quiet-Zone Buffer (15 min)</div>
          <p class="text-xs text-stone-500 mt-0.5">Add a 15-minute calming sanitation buffer between canine and feline sessions.</p>
        </div>
        <BaseToggle v-model="quietZoneRequired" />
      </div>
    </div>
  </div>

  <!-- Notifications & Alerts -->
  <div v-else-if="props.tab === 'notifications'" class="bg-white rounded-2xl border border-warm-200/90 p-6 shadow-card space-y-5">
    <div>
      <h2 class="text-lg font-bold text-stone-900">Notifications &amp; Alerts</h2>
      <p class="text-xs sm:text-sm text-stone-500 mt-0.5">
        Choose which operational alerts trigger emails and dashboard banners.
      </p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div class="p-4 rounded-xl bg-warm-50/70 border border-warm-200/80 flex items-start justify-between gap-3">
        <div>
          <div class="text-sm font-bold text-stone-900">New Order &amp; Inquiry Emails</div>
          <p class="text-xs text-stone-500 mt-0.5">Send instant notifications to velvetpaws.atelier@example.com.</p>
        </div>
        <BaseToggle v-model="emailOrderAlerts" />
      </div>

      <div class="p-4 rounded-xl bg-warm-50/70 border border-warm-200/80 flex items-start justify-between gap-3">
        <div>
          <div class="text-sm font-bold text-stone-900">Daily Settlement Digest</div>
          <p class="text-xs text-stone-500 mt-0.5">Receive a morning summary of cleared balances and low-stock SKUs.</p>
        </div>
        <BaseToggle v-model="dailyDigest" />
      </div>
    </div>
  </div>

  <!-- Staff & Permissions -->
  <div v-else class="bg-white rounded-2xl border border-warm-200/90 p-6 shadow-card space-y-5">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h2 class="text-lg font-bold text-stone-900">Staff &amp; Permissions</h2>
        <p class="text-xs sm:text-sm text-stone-500 mt-0.5">
          Team members authorized to manage Velvet Paws inventory, appointments, and payouts.
        </p>
      </div>
      <span class="px-3 py-1 rounded-xl bg-[#FFF6ED] text-[#9A3412] border border-[#FED7AA] text-xs font-bold self-start sm:self-center">
        3 Active Seats
      </span>
    </div>

    <div class="divide-y divide-warm-100 border border-warm-200/80 rounded-xl overflow-hidden">
      <div class="p-4 bg-white flex items-center justify-between gap-3">
        <div>
          <div class="text-sm font-bold text-stone-900">Clara Lin (Owner)</div>
          <div class="text-xs text-stone-500">clara@velvetpaws.example • Full Store &amp; Banking Access</div>
        </div>
        <span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-xs font-bold">Owner</span>
      </div>

      <div class="p-4 bg-warm-50/50 flex items-center justify-between gap-3">
        <div>
          <div class="text-sm font-bold text-stone-900">Julian Ortega</div>
          <div class="text-xs text-stone-500">julian@velvetpaws.example • Holistic Practitioner &amp; Bookings</div>
        </div>
        <span class="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80 text-xs font-bold">Practitioner</span>
      </div>

      <div class="p-4 bg-white flex items-center justify-between gap-3">
        <div>
          <div class="text-sm font-bold text-stone-900">Maya Bennett</div>
          <div class="text-xs text-stone-500">maya@velvetpaws.example • Orders, Fulfillment &amp; Messages</div>
        </div>
        <span class="px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200/80 text-xs font-bold">Fulfillment</span>
      </div>
    </div>
  </div>
</template>
