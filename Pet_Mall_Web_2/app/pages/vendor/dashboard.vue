<template>
  <div class="space-y-6">
    <!-- 4 Key Metric / KPI Cards -->
    <DashboardStatCards v-reveal.group />

    <!-- Main Grid: Orders & Appointments (Left) + Alerts, Revenue Chart & Live Link (Right) -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <!-- Left Column (Wider: 2 cols on desktop) -->
      <div class="lg:col-span-2 space-y-6">
        <!-- Incoming Orders Table -->
        <DashboardOrdersTable v-reveal />

        <!-- Holistic Service Appointments -->
        <DashboardServiceBookings v-reveal />
      </div>

      <!-- Right Column (1 col on desktop) -->
      <div class="space-y-6">
        <!-- Store Alerts with live indicator -->
        <DashboardStoreAlerts v-reveal />

        <!-- Weekly Revenue Stacked Chart -->
        <DashboardRevenueChart v-reveal />

        <!-- Stall Live Link & Quick Copy -->
        <DashboardStallShareLink v-reveal />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ middleware: ['vendor-only'] })
useHead({
  title: 'Merchant Dashboard • Velvet Paws Atelier | Pet Mall',
  meta: [
    { name: 'description', content: 'Pet Mall Multi-vendor Merchant Dashboard' }
  ]
})
</script>
