<script setup lang="ts">
import { ref } from 'vue'
import BaseToggle from '~/components/ui/BaseToggle.vue'
import { useProducts } from '~/composables/useProducts'

const { showToast } = useProducts()

const storeName = ref('Velvet Paws Atelier & Apothecary')
const storeSlug = ref('velvet-paws')
const merchantBio = ref(
  'Small-batch botanical balms, organic herbal tinctures, and calming holistic wellness rituals crafted in Portland for sensitive dogs and indoor cats.',
)
const businessCategory = ref('Holistic Apothecary & Care')
const stallLocation = ref('Stall #VP-892 • Portland Artisan Pavilion, Floor 2')

const operatingHours = ref([
  { day: 'Monday to Friday', hours: '09:00 AM to 06:30 PM', open: true },
  { day: 'Saturday', hours: '10:00 AM to 05:00 PM', open: true },
  { day: 'Sunday', hours: '11:00 AM to 03:00 PM', open: true },
])

const shippingSummary = ref(
  'Orders placed before 2:00 PM PST ship same-day in recyclable insulated mailers. Free standard shipping on orders over $45; local stall pickup ready within 2 hours.',
)
const safetyReturnPolicy = ref(
  'All topical balms and chews are 100% food-grade, poultry-free, and vet-reviewed. Unopened items qualify for a 30-day return; opened wellness items are covered by our Gentle Coat Guarantee.',
)

const liveInquiryEnabled = ref(true)
const afterHoursAutoReply = ref(true)
const smsUrgentDispatch = ref(false)
const autoReplySnippet = ref(
  'Thanks for messaging Velvet Paws! Our apothecary team is away until 9:00 AM PST, and we will respond to your pet care question first thing.',
)

const socialProfiles = ref([
  { id: 'ig', name: 'Instagram', handle: '@velvetpaws.atelier', connected: true },
  { id: 'tt', name: 'TikTok Shop', handle: '@velvetpaws.pdx', connected: false },
  { id: 'pin', name: 'Pinterest', handle: 'Velvet Paws Apothecary', connected: true },
])

const copyStoreUrl = () => {
  showToast(`Copied storefront link: petmall.com/vendors/${storeSlug.value}`)
}

const toggleSocial = (id: string) => {
  const target = socialProfiles.value.find((s) => s.id === id)
  if (!target) return
  target.connected = !target.connected
  showToast(
    target.connected
      ? `Connected ${target.name} (${target.handle}).`
      : `Disconnected ${target.name}.`,
  )
}

const triggerMediaNotice = (label: string) => {
  showToast(`${label} uploader is a static UI preview.`)
}
</script>

<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
    <!-- Left Main Form Column (8 cols) -->
    <div class="lg:col-span-8 space-y-6">
      <!-- 1. Store Identity & Visuals -->
      <section class="bg-white rounded-2xl border border-warm-200/90 shadow-card overflow-hidden">
        <div class="p-5 sm:p-6 border-b border-warm-200/80">
          <h2 class="text-base font-bold text-stone-900">Store Identity &amp; Visuals</h2>
          <p class="text-xs text-stone-500 mt-0.5 font-medium">
            Your storefront cover banner, logo, public URL, and artisan description shown to PetMall shoppers.
          </p>
        </div>

        <div class="p-5 sm:p-6 space-y-6">
          <!-- Store Banner + Overlapping Avatar -->
          <div>
            <div class="relative h-36 sm:h-44 rounded-2xl overflow-hidden border border-warm-200 bg-warm-100">
              <img
                src="https://images.unsplash.com/photo-1548199973-03cce0bbc87b?w=1200&auto=format&fit=crop&q=80"
                alt="Velvet Paws storefront banner"
                class="w-full h-full object-cover"
              />
              <div class="absolute inset-0 bg-gradient-to-t from-stone-900/55 via-stone-900/15 to-transparent" />
              <button
                type="button"
                class="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white text-xs font-bold text-stone-800 shadow-sm transition-colors cursor-pointer"
                @click="triggerMediaNotice('Store banner')"
              >
                <svg class="w-3.5 h-3.5 text-stone-600" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span>Change Cover Banner</span>
              </button>
            </div>

            <div class="-mt-10 ml-4 sm:ml-6 relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div class="flex items-end gap-3.5">
                <div class="relative w-20 h-20 rounded-2xl overflow-hidden border-4 border-white shadow-md bg-white shrink-0">
                  <img
                    src="https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?w=200&auto=format&fit=crop&q=80"
                    alt="Store Avatar"
                    class="w-full h-full object-cover"
                  />
                </div>
                <div class="pb-1">
                  <div class="text-sm font-bold text-stone-900">{{ storeName }}</div>
                  <div class="text-xs text-stone-500 font-medium">Recommended avatar: 400 × 400 px PNG or JPG</div>
                </div>
              </div>

              <button
                type="button"
                class="self-start sm:self-end px-3 py-1.5 rounded-xl border border-warm-200 bg-white hover:bg-warm-50 text-xs font-bold text-stone-700 shadow-sm cursor-pointer"
                @click="triggerMediaNotice('Store avatar')"
              >
                Update Logo
              </button>
            </div>
          </div>

          <!-- Form Fields -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="sm:col-span-2">
              <label class="block text-xs font-bold text-stone-700 mb-1.5">Store Public Name</label>
              <input
                v-model="storeName"
                type="text"
                class="w-full px-3.5 py-2.5 rounded-xl bg-warm-50/60 border border-warm-200 text-sm font-medium text-stone-800 focus:outline-none focus:bg-white focus:border-brand-500"
              />
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-bold text-stone-700 mb-1.5">Store URL &amp; Marketplace Domain</label>
              <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div class="flex flex-1 items-center rounded-xl border border-warm-200 bg-warm-50/60 overflow-hidden focus-within:bg-white focus-within:border-brand-500">
                  <span class="px-3 py-2.5 bg-warm-100/80 border-r border-warm-200 text-xs font-semibold text-stone-500 whitespace-nowrap">
                    petmall.com/vendors/
                  </span>
                  <input
                    v-model="storeSlug"
                    type="text"
                    class="flex-1 px-3 py-2.5 bg-transparent text-sm font-semibold text-stone-800 focus:outline-none min-w-0"
                  />
                </div>
                <button
                  type="button"
                  class="px-3.5 py-2.5 rounded-xl border border-warm-200 bg-white hover:bg-warm-50 text-xs font-bold text-stone-700 shrink-0 cursor-pointer"
                  @click="copyStoreUrl"
                >
                  Copy Domain
                </button>
              </div>
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-bold text-stone-700 mb-1.5">Merchant Bio</label>
              <textarea
                v-model="merchantBio"
                rows="3"
                class="w-full px-3.5 py-2.5 rounded-xl bg-warm-50/60 border border-warm-200 text-sm text-stone-800 leading-relaxed focus:outline-none focus:bg-white focus:border-brand-500"
              />
            </div>

            <div>
              <label class="block text-xs font-bold text-stone-700 mb-1.5">Business Category</label>
              <select
                v-model="businessCategory"
                class="w-full px-3.5 py-2.5 rounded-xl bg-warm-50/60 border border-warm-200 text-sm font-semibold text-stone-800 focus:outline-none focus:bg-white focus:border-brand-500 cursor-pointer"
              >
                <option>Holistic Apothecary & Care</option>
                <option>Artisan Treats & Bakery</option>
                <option>Grooming & Spa Studio</option>
                <option>Handmade Pet Accessories</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-bold text-stone-700 mb-1.5">Physical Marketplace Stall / Location</label>
              <input
                v-model="stallLocation"
                type="text"
                class="w-full px-3.5 py-2.5 rounded-xl bg-warm-50/60 border border-warm-200 text-sm font-medium text-stone-800 focus:outline-none focus:bg-white focus:border-brand-500"
              />
            </div>
          </div>
        </div>
      </section>

      <!-- 2. Store Operating Hours -->
      <section class="bg-white rounded-2xl border border-warm-200/90 shadow-card overflow-hidden">
        <div class="p-5 sm:p-6 border-b border-warm-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 class="text-base font-bold text-stone-900">Store Operating Hours</h2>
            <p class="text-xs text-stone-500 mt-0.5 font-medium">
              Active customer support &amp; physical stall hours (Pacific Time • PST).
            </p>
          </div>
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-xs font-bold self-start sm:self-center">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Currently Open
          </span>
        </div>

        <div class="p-5 sm:p-6 space-y-3">
          <div
            v-for="slot in operatingHours"
            :key="slot.day"
            class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-warm-50/60 border border-warm-200/80"
          >
            <div class="flex items-center gap-3">
              <BaseToggle v-model="slot.open" />
              <span class="text-sm font-bold text-stone-800">{{ slot.day }}</span>
            </div>

            <div class="flex items-center gap-2">
              <input
                v-model="slot.hours"
                :disabled="!slot.open"
                type="text"
                class="px-3 py-1.5 rounded-lg border border-warm-200 bg-white text-xs font-semibold text-stone-700 disabled:opacity-50 focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>
        </div>
      </section>

      <!-- 3. Shipping, Pet Safety & Return Policies -->
      <section class="bg-white rounded-2xl border border-warm-200/90 shadow-card overflow-hidden">
        <div class="p-5 sm:p-6 border-b border-warm-200/80">
          <h2 class="text-base font-bold text-stone-900">Shipping, Pet Safety &amp; Return Policies</h2>
          <p class="text-xs text-stone-500 mt-0.5 font-medium">
            Displayed on product detail pages and order confirmation receipts.
          </p>
        </div>

        <div class="p-5 sm:p-6 space-y-4">
          <div>
            <label class="block text-xs font-bold text-stone-700 mb-1.5">Shipping &amp; Fulfillment Policy</label>
            <textarea
              v-model="shippingSummary"
              rows="2"
              class="w-full px-3.5 py-2.5 rounded-xl bg-warm-50/60 border border-warm-200 text-sm text-stone-800 leading-relaxed focus:outline-none focus:bg-white focus:border-brand-500"
            />
          </div>

          <div>
            <label class="block text-xs font-bold text-stone-700 mb-1.5">Pet Safety &amp; Return Policy</label>
            <textarea
              v-model="safetyReturnPolicy"
              rows="2"
              class="w-full px-3.5 py-2.5 rounded-xl bg-warm-50/60 border border-warm-200 text-sm text-stone-800 leading-relaxed focus:outline-none focus:bg-white focus:border-brand-500"
            />
          </div>
        </div>
      </section>

      <!-- 4. Direct Inquiries & Alerts -->
      <section class="bg-white rounded-2xl border border-warm-200/90 shadow-card overflow-hidden">
        <div class="p-5 sm:p-6 border-b border-warm-200/80">
          <h2 class="text-base font-bold text-stone-900">Direct Inquiries &amp; Alerts</h2>
          <p class="text-xs text-stone-500 mt-0.5 font-medium">
            Control how customers message your stall and when urgent order alerts fire.
          </p>
        </div>

        <div class="p-5 sm:p-6 space-y-4">
          <div class="flex items-start justify-between gap-4 p-3.5 rounded-xl bg-warm-50/60 border border-warm-200/80">
            <div>
              <div class="text-sm font-bold text-stone-900">Live Customer Inquiry Chat</div>
              <p class="text-xs text-stone-500 mt-0.5">
                Allow verified pet parents to start live conversations from your storefront and product pages.
              </p>
            </div>
            <BaseToggle v-model="liveInquiryEnabled" />
          </div>

          <div class="p-3.5 rounded-xl bg-warm-50/60 border border-warm-200/80 space-y-3">
            <div class="flex items-start justify-between gap-4">
              <div>
                <div class="text-sm font-bold text-stone-900">After-Hours Auto-Reply</div>
                <p class="text-xs text-stone-500 mt-0.5">
                  Send an automatic greeting with expected response times outside active store hours.
                </p>
              </div>
              <BaseToggle v-model="afterHoursAutoReply" />
            </div>

            <div v-if="afterHoursAutoReply">
              <input
                v-model="autoReplySnippet"
                type="text"
                class="w-full px-3 py-2 rounded-xl bg-white border border-warm-200 text-xs text-stone-700 focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>

          <div class="flex items-start justify-between gap-4 p-3.5 rounded-xl bg-warm-50/60 border border-warm-200/80">
            <div>
              <div class="text-sm font-bold text-stone-900">SMS Urgent Dispatch Alerts</div>
              <p class="text-xs text-stone-500 mt-0.5">
                Receive an instant SMS when a same-day local pickup or holistic booking requires confirmation.
              </p>
            </div>
            <BaseToggle v-model="smsUrgentDispatch" />
          </div>
        </div>
      </section>
    </div>

    <!-- Right Sidebar Insights Column (4 cols) -->
    <div class="lg:col-span-4 space-y-6">
      <!-- Profile Strength Indicator -->
      <section class="bg-white rounded-2xl border border-warm-200/90 p-5 shadow-card space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold text-stone-900">Profile Strength</h2>
          <span class="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-xs font-extrabold">
            92% Strong
          </span>
        </div>

        <div class="w-full h-2.5 rounded-full bg-warm-100 overflow-hidden">
          <div class="h-full rounded-full bg-[#10B981]" style="width: 92%;" />
        </div>

        <ul class="space-y-2 text-xs">
          <li class="flex items-center gap-2 text-stone-700 font-medium">
            <span class="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-[10px]">✓</span>
            <span>Verified Artisan Identity &amp; Bank Account</span>
          </li>
          <li class="flex items-center gap-2 text-stone-700 font-medium">
            <span class="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-[10px]">✓</span>
            <span>Storefront Banner, Logo &amp; Bio Published</span>
          </li>
          <li class="flex items-center gap-2 text-stone-700 font-medium">
            <span class="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-[10px]">✓</span>
            <span>Pet Safety &amp; Return Guarantees Set</span>
          </li>
          <li class="flex items-center gap-2 text-stone-500 font-medium">
            <span class="w-4 h-4 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-[10px]">!</span>
            <span>Connect TikTok Shop for +8% reach</span>
          </li>
        </ul>
      </section>

      <!-- Social Profile Connection UI -->
      <section class="bg-white rounded-2xl border border-warm-200/90 p-5 shadow-card space-y-4">
        <div>
          <h2 class="text-sm font-bold text-stone-900">Social Profile Connections</h2>
          <p class="text-xs text-stone-500 mt-0.5">Display verified social badges on your storefront.</p>
        </div>

        <div class="space-y-2.5">
          <div
            v-for="social in socialProfiles"
            :key="social.id"
            class="flex items-center justify-between gap-2 p-3 rounded-xl bg-warm-50/70 border border-warm-200/80"
          >
            <div class="min-w-0">
              <div class="text-xs font-bold text-stone-900">{{ social.name }}</div>
              <div class="text-[11px] text-stone-500 truncate">{{ social.handle }}</div>
            </div>

            <button
              type="button"
              class="px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors shrink-0 cursor-pointer"
              :class="
                social.connected
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80 hover:bg-emerald-100'
                  : 'bg-white text-stone-700 border border-warm-200 hover:bg-warm-100'
              "
              @click="toggleSocial(social.id)"
            >
              {{ social.connected ? 'Connected' : 'Connect' }}
            </button>
          </div>
        </div>
      </section>

      <!-- Store Traffic Snapshot -->
      <section class="bg-white rounded-2xl border border-warm-200/90 p-5 shadow-card space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold text-stone-900">Store Traffic Snapshot</h2>
          <span class="text-[11px] font-semibold text-stone-500">Last 30 days</span>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="p-3 rounded-xl bg-warm-50/80 border border-warm-200/70">
            <div class="text-[11px] font-bold uppercase tracking-wider text-stone-500">Store Views</div>
            <div class="text-lg font-extrabold text-stone-900 mt-1">14.8k</div>
            <div class="text-[11px] font-bold text-emerald-700 mt-0.5">↑ +16.2%</div>
          </div>

          <div class="p-3 rounded-xl bg-warm-50/80 border border-warm-200/70">
            <div class="text-[11px] font-bold uppercase tracking-wider text-stone-500">Conversion</div>
            <div class="text-lg font-extrabold text-stone-900 mt-1">4.2%</div>
            <div class="text-[11px] font-bold text-emerald-700 mt-0.5">↑ +0.6%</div>
          </div>
        </div>
      </section>

      <!-- Saved / Favorite Statistics -->
      <section class="bg-white rounded-2xl border border-warm-200/90 p-5 shadow-card space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold text-stone-900">Saved &amp; Favorites</h2>
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/80 text-[11px] font-bold">
            ♥ +14%
          </span>
        </div>

        <div class="flex items-baseline gap-2">
          <span class="text-2xl font-extrabold text-stone-900">1,284</span>
          <span class="text-xs text-stone-500 font-medium">pet parents favorited your stall</span>
        </div>

        <div class="p-3 rounded-xl bg-[#FFF6ED] border border-[#FED7AA]/80 text-xs">
          <div class="font-bold text-[#9A3412]">Most Wishlisted Product</div>
          <div class="text-stone-700 font-semibold mt-0.5">Chamomile &amp; Oat Soothing Paw Balm (412 saves)</div>
        </div>
      </section>
    </div>
  </div>
</template>
