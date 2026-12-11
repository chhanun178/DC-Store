<script setup lang="ts">
export interface DossierOrderItem {
  id: string
  date: string
  summary: string
  total: string
  status: 'Preparing' | 'Delivered' | 'Scheduled'
}

export interface CustomerDossier {
  customerName: string
  avatarUrl: string
  tierLabel: string
  memberSince: string
  email: string
  phone: string
  location: string
  lifetimeSpent: string
  pet: {
    name: string
    speciesBreed: string
    age: string
    weight: string
    photoUrl: string
  }
  allergies: string[]
  careNotes: string
  orders: DossierOrderItem[]
}

const props = defineProps<{
  dossier: CustomerDossier
}>()

const emit = defineEmits<{
  viewOrder: [orderId: string]
  createInvoice: []
}>()
</script>

<template>
  <aside class="flex flex-col bg-white rounded-2xl border border-warm-200/90 shadow-card overflow-hidden h-full min-h-[420px] lg:min-h-[540px] lg:max-h-[760px]">
    <!-- Dossier Header -->
    <div class="px-4 py-3.5 border-b border-warm-200/80 flex items-center justify-between">
      <h2 class="text-sm font-bold text-stone-900">Customer &amp; Pet Dossier</h2>
      <span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[11px] font-bold">
        {{ props.dossier.tierLabel }}
      </span>
    </div>

    <!-- Scrollable Dossier Content -->
    <div class="flex-1 overflow-y-auto p-4 space-y-5">
      <!-- Customer Profile -->
      <div class="space-y-3">
        <div class="flex items-center gap-3">
          <img
            :src="props.dossier.avatarUrl"
            :alt="props.dossier.customerName"
            class="w-12 h-12 rounded-2xl object-cover ring-1 ring-warm-200 shrink-0"
          />
          <div class="min-w-0">
            <div class="text-sm font-bold text-stone-900 truncate">{{ props.dossier.customerName }}</div>
            <div class="text-xs text-stone-500">{{ props.dossier.memberSince }} • {{ props.dossier.lifetimeSpent }} spent</div>
          </div>
        </div>

        <div class="rounded-xl bg-warm-50/70 border border-warm-200/70 p-3 space-y-1.5 text-xs text-stone-600">
          <div class="flex items-center justify-between gap-2">
            <span class="text-stone-400 font-medium">Email</span>
            <span class="font-semibold text-stone-800 truncate">{{ props.dossier.email }}</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-stone-400 font-medium">Phone</span>
            <span class="font-semibold text-stone-800">{{ props.dossier.phone }}</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-stone-400 font-medium">Location</span>
            <span class="font-semibold text-stone-800">{{ props.dossier.location }}</span>
          </div>
        </div>
      </div>

      <!-- Pet Profile -->
      <div class="pt-4 border-t border-warm-200/80 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-xs font-bold uppercase tracking-wider text-stone-500">Pet Profile</h3>
          <span class="text-[11px] font-semibold text-[#D46213]">Verified Patient</span>
        </div>

        <div class="flex items-center gap-3 p-3 rounded-xl bg-[#FFFDF9] border border-warm-200/90">
          <img
            :src="props.dossier.pet.photoUrl"
            :alt="props.dossier.pet.name"
            class="w-12 h-12 rounded-xl object-cover ring-1 ring-warm-200 shrink-0"
          />
          <div class="min-w-0">
            <div class="text-sm font-bold text-stone-900">{{ props.dossier.pet.name }}</div>
            <div class="text-xs text-stone-600 font-medium truncate">{{ props.dossier.pet.speciesBreed }}</div>
            <div class="text-[11px] text-stone-500 mt-0.5">
              {{ props.dossier.pet.age }} • {{ props.dossier.pet.weight }}
            </div>
          </div>
        </div>
      </div>

      <!-- Allergies & Care Information -->
      <div class="pt-4 border-t border-warm-200/80 space-y-2.5">
        <h3 class="text-xs font-bold uppercase tracking-wider text-stone-500">Allergies &amp; Care Notes</h3>

        <div class="flex flex-wrap gap-1.5">
          <span
            v-for="allergy in props.dossier.allergies"
            :key="allergy"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200/80 text-[11px] font-bold"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-rose-500" />
            {{ allergy }}
          </span>
        </div>

        <p class="text-xs text-stone-600 leading-relaxed rounded-xl bg-amber-50/50 border border-amber-200/60 p-3">
          {{ props.dossier.careNotes }}
        </p>
      </div>

      <!-- Order History -->
      <div class="pt-4 border-t border-warm-200/80 space-y-2.5">
        <div class="flex items-center justify-between">
          <h3 class="text-xs font-bold uppercase tracking-wider text-stone-500">Order History</h3>
          <span class="text-[11px] font-semibold text-stone-500">{{ props.dossier.orders.length }} recent</span>
        </div>

        <div class="space-y-2">
          <div
            v-for="order in props.dossier.orders"
            :key="order.id"
            class="p-3 rounded-xl border border-warm-200/80 bg-warm-50/50 space-y-1.5"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-[#B45309]">{{ order.id }}</span>
              <span
                class="px-2 py-0.5 rounded-full text-[10px] font-bold"
                :class="{
                  'bg-amber-50 text-amber-800 border border-amber-200/80': order.status === 'Preparing',
                  'bg-emerald-50 text-emerald-700 border border-emerald-200/80': order.status === 'Delivered',
                  'bg-sky-50 text-sky-700 border border-sky-200/80': order.status === 'Scheduled',
                }"
              >
                {{ order.status }}
              </span>
            </div>
            <p class="text-xs font-semibold text-stone-800">{{ order.summary }}</p>
            <div class="flex items-center justify-between text-[11px] text-stone-500">
              <span>{{ order.date }}</span>
              <span class="font-bold text-stone-900">{{ order.total }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Bottom Action Buttons -->
    <div class="p-4 border-t border-warm-200/80 bg-warm-50/50 grid grid-cols-2 gap-2.5">
      <button
        type="button"
        class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-warm-200 bg-white hover:bg-warm-50 text-xs font-bold text-stone-800 transition-colors shadow-sm cursor-pointer"
        @click="emit('viewOrder', props.dossier.orders[0]?.id || '#ORD-9028')"
      >
        <svg class="w-4 h-4 text-stone-500" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
        </svg>
        <span>View Order</span>
      </button>

      <button
        type="button"
        class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-bold transition-colors shadow-sm cursor-pointer"
        @click="emit('createInvoice')"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <span>Create Invoice</span>
      </button>
    </div>
  </aside>
</template>
