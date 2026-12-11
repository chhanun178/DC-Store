<script setup lang="ts">
const { data, change } = useShopping()
const notes = ref(data.value.notes)
watch(() => data.value.notes, value => { notes.value = value })
function saveNotes() {
  if (notes.value !== data.value.notes) void change({ type: 'notes', value: notes.value })
}
const max = 300
</script>

<template>
  <section class="rounded-2xl border border-warm-200 bg-white p-5 shadow-card" aria-labelledby="notes-title">
    <h2 id="notes-title" class="text-sm font-bold text-[#141b2b]">Delivery instructions</h2>
    <label for="delivery-notes" class="sr-only">Delivery instructions</label>
    <textarea
      id="delivery-notes"
      v-model="notes"
      @change="saveNotes"
      rows="4"
      :maxlength="max"
      placeholder="Add instructions for your courier"
      class="mt-3 w-full resize-y rounded-xl border border-warm-200 bg-[#fdf8f6] px-3 py-2.5 text-sm placeholder-stone-400 focus:border-brand-400 focus:outline-none"
    />
    <div class="mt-1 text-right text-[11px] text-stone-400">{{ notes.length }}/{{ max }}</div>
  </section>
</template>
