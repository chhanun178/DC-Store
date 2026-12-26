<script setup lang="ts">
export type PayoutCadence = 'daily' | 'weekly' | 'monthly'

const props = defineProps<{
  selectedSchedule: PayoutCadence
  editingAccount: boolean
  saving?: boolean
  bankName: string
  accountHolder: string
  accountLast4: string
  routingLast4: string
}>()

const emit = defineEmits<{
  'update:selectedSchedule': [value: PayoutCadence]
  'update:editingAccount': [value: boolean]
  'update:bankName': [value: string]
  'update:accountHolder': [value: string]
  'update:accountLast4': [value: string]
  'update:routingLast4': [value: string]
  saveAccount: []
}>()

const scheduleOptions: Array<{
  id: PayoutCadence
  title: string
  cadence: string
  description: string
}> = [
  {
    id: 'daily',
    title: 'Daily',
    cadence: 'Every business day',
    description: 'Cleared funds auto-sweep at 5:00 PM.',
  },
  {
    id: 'weekly',
    title: 'Weekly',
    cadence: 'Every Wednesday',
    description: 'Recommended • Consolidated weekly ACH deposit.',
  },
  {
    id: 'monthly',
    title: 'Monthly',
    cadence: '1st of every month',
    description: 'Single monthly settlement for bookkeeping.',
  },
]
</script>

<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
    <!-- Connected Payout Account & Transfer Schedule (8 cols) -->
    <div class="lg:col-span-8 bg-white rounded-2xl p-5 sm:p-6 shadow-card space-y-6">
      <!-- Connected Payout Account -->
      <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-warm-200/80">
        <div class="flex items-start gap-4">
          <div class="w-12 h-12 rounded-2xl bg-[#CAF0F8] border border-[#90E0EF] text-[#C2410C] flex items-center justify-center shrink-0">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 10h18M4 10v8m4-8v8m4-8v8m4-8v8m4-8v8M2 18h20M12 3l9 5H3l9-5z" />
            </svg>
          </div>

          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-base font-bold text-stone-900">Connected Payout Account</h2>
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-bold">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Primary ACH
              </span>
            </div>

            <p class="text-sm font-semibold text-stone-800">
              {{ props.bankName }} • Business Checking (•••• {{ props.accountLast4 }})
            </p>
            <p class="text-xs text-stone-500 font-medium">
              Account Holder: <span class="text-stone-700 font-semibold">{{ props.accountHolder }}</span>
              <span class="mx-1.5 text-stone-300">•</span>
              Routing: <span class="text-stone-700 font-semibold">•••• {{ props.routingLast4 }}</span>
              <span class="mx-1.5 text-stone-300">•</span>
              Currency: <span class="text-stone-700 font-semibold">USD</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-warm-200 bg-white hover:bg-warm-50 text-xs font-bold text-stone-800 transition-colors shadow-sm shrink-0 self-start cursor-pointer"
          @click="emit('update:editingAccount', !props.editingAccount)"
        >
          <svg class="w-4 h-4 text-stone-500" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
          <span>{{ props.editingAccount ? 'Close Editor' : 'Edit Account' }}</span>
        </button>
      </div>

      <!-- Inline Edit Account Form -->
      <div
        v-if="props.editingAccount"
        class="p-4 rounded-xl bg-warm-50/80 border border-warm-200 space-y-4"
      >
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold uppercase tracking-wider text-stone-600">Update Settlement Bank Details</span>
          <span class="text-[11px] font-medium text-stone-500">Encrypted masked digits</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-stone-700 mb-1">Bank Institution</label>
            <input
              :value="props.bankName"
              type="text"
              class="w-full px-3 py-2 rounded-xl bg-white shadow-card text-sm text-stone-800 focus:outline-none focus:border-brand-500"
              @input="emit('update:bankName', ($event.target as HTMLInputElement).value)"
            />
          </div>
          <div>
            <label class="block text-xs font-semibold text-stone-700 mb-1">Account Holder</label>
            <input
              :value="props.accountHolder"
              type="text"
              class="w-full px-3 py-2 rounded-xl bg-white shadow-card text-sm text-stone-800 focus:outline-none focus:border-brand-500"
              @input="emit('update:accountHolder', ($event.target as HTMLInputElement).value)"
            />
          </div>
          <div>
            <label class="block text-xs font-semibold text-stone-700 mb-1">Account Ending Digits (4 digits)</label>
            <input
              :value="props.accountLast4"
              type="text"
              maxlength="4"
              class="w-full px-3 py-2 rounded-xl bg-white shadow-card text-sm text-stone-800 focus:outline-none focus:border-brand-500"
              @input="emit('update:accountLast4', ($event.target as HTMLInputElement).value)"
            />
          </div>
          <div>
            <label class="block text-xs font-semibold text-stone-700 mb-1">Routing Ending Digits (4 digits)</label>
            <input
              :value="props.routingLast4"
              type="text"
              maxlength="4"
              class="w-full px-3 py-2 rounded-xl bg-white shadow-card text-sm text-stone-800 focus:outline-none focus:border-brand-500"
              @input="emit('update:routingLast4', ($event.target as HTMLInputElement).value)"
            />
          </div>
        </div>

        <div class="flex items-center justify-end gap-2">
          <button
            type="button"
            class="px-3 py-1.5 rounded-xl border border-warm-200 bg-white text-xs font-semibold text-stone-700 hover:bg-warm-50 cursor-pointer"
            @click="emit('update:editingAccount', false)"
          >
            Cancel
          </button>
          <button
            type="button"
            :disabled="props.saving"
            class="px-3.5 py-1.5 rounded-xl bg-[#03045E] hover:bg-[#7C2D12] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            @click="emit('saveAccount')"
          >
            {{ props.saving ? 'Saving...' : 'Save Bank Details' }}
          </button>
        </div>
      </div>

      <!-- Transfer Schedule Options -->
      <div class="space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-bold text-stone-900">Transfer Schedule</h3>
            <p class="text-xs text-stone-500 font-medium">Choose how often available funds automatically settle to your bank.</p>
          </div>
          <span class="text-xs font-semibold text-[#0077B6] self-start sm:self-center">
            No minimum payout threshold
          </span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            v-for="option in scheduleOptions"
            :key="option.id"
            type="button"
            :disabled="props.saving"
            class="text-left p-4 rounded-xl border transition-all cursor-pointer disabled:opacity-60"
            :class="
              props.selectedSchedule === option.id
                ? 'bg-[#CAF0F8] border-[#0077B6] ring-1 ring-[#0077B6]/20 shadow-sm'
                : 'bg-warm-50/50 border-warm-200 hover:border-warm-300 hover:bg-white'
            "
            @click="emit('update:selectedSchedule', option.id)"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-bold text-stone-900">{{ option.title }}</span>
              <span
                class="w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0"
                :class="props.selectedSchedule === option.id ? 'border-[#0077B6]' : 'border-stone-300'"
              >
                <span
                  v-if="props.selectedSchedule === option.id"
                  class="w-2 h-2 rounded-full bg-[#0077B6]"
                />
              </span>
            </div>
            <div class="text-xs font-bold text-[#B45309] mt-1">{{ option.cadence }}</div>
            <p class="text-xs text-stone-500 mt-1.5 leading-relaxed">{{ option.description }}</p>
          </button>
        </div>
      </div>
    </div>

    <!-- Payment Processing Fee Information (4 cols) -->
    <div class="lg:col-span-4 bg-white rounded-2xl p-5 sm:p-6 shadow-card flex flex-col justify-between space-y-5">
      <div class="space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-700 flex items-center justify-center shrink-0">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
              </svg>
            </div>
            <div>
              <h2 class="text-base font-bold text-stone-900">Settlement Fees</h2>
              <p class="text-xs text-stone-500">Transparent merchant fee rates</p>
            </div>
          </div>
        </div>

        <div class="space-y-2.5 text-xs">
          <div class="flex items-center justify-between p-3 rounded-xl bg-warm-50/70 border border-warm-200/70">
            <div>
              <div class="font-bold text-stone-800">DC Store Platform Fee</div>
              <div class="text-stone-500">Deducted per settled order</div>
            </div>
            <span class="font-extrabold text-stone-900 text-sm">5.0%</span>
          </div>

          <div class="flex items-center justify-between p-3 rounded-xl bg-warm-50/70 border border-warm-200/70">
            <div>
              <div class="font-bold text-stone-800">Standard ACH Transfer</div>
              <div class="text-stone-500">1 to 2 business days</div>
            </div>
            <span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/70 font-bold">Free</span>
          </div>

          <div class="flex items-center justify-between p-3 rounded-xl bg-warm-50/70 border border-warm-200/70">
            <div>
              <div class="font-bold text-stone-800">Instant Express Transfer</div>
              <div class="text-stone-500">Immediate settlement</div>
            </div>
            <span class="font-extrabold text-stone-900 text-sm">1.0%</span>
          </div>

          <div class="flex items-center justify-between p-3 rounded-xl bg-warm-50/70 border border-warm-200/70">
            <div>
              <div class="font-bold text-stone-800">Cancelled / Refunded Orders</div>
              <div class="text-stone-500">Platform fee waived</div>
            </div>
            <span class="font-extrabold text-emerald-700 text-sm">$0.00</span>
          </div>
        </div>
      </div>

      <div class="rounded-xl bg-[#FFFDF9] border border-warm-200 p-3.5 text-xs text-stone-600 flex items-center justify-between gap-2">
        <div>
          <div class="font-bold text-stone-800">Tax Compliance (W-9)</div>
          <div class="text-stone-500 mt-0.5">1099-K reporting synced to ledger</div>
        </div>
        <span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 font-bold shrink-0">
          Verified
        </span>
      </div>
    </div>
  </div>
</template>
