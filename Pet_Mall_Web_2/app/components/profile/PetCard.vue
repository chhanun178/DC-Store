<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'
import type { CustomerPet } from '~/types/customer-profile'
import { PROFILE_API } from '~/utils/customerProfile'

const { pet } = defineProps<{ pet: CustomerPet }>()
const emit = defineEmits<{ edit: [photoUrl: string] }>()
const { authorizedFetch, user } = useAuth()
const photoUrl = ref('')

watch([() => pet.photoVersion, () => user.value?.id], async ([version, owner], _previous, onCleanup) => {
  photoUrl.value = ''
  if (!version || !owner) return

  const request = new AbortController()
  let url: string | undefined
  onCleanup(() => {
    request.abort()
    if (url) URL.revokeObjectURL(url)
  })

  try {
    const image = await authorizedFetch<Blob>(`${PROFILE_API}/pets/${pet.id}/photo`, {
      responseType: 'blob',
      signal: request.signal,
    })
    if (!request.signal.aborted && user.value?.id === owner) {
      url = URL.createObjectURL(image)
      photoUrl.value = url
    }
  } catch {
    // An unavailable photo uses the pet's initial.
  }
}, { immediate: true })
</script>

<template>
  <button
    type="button"
    :aria-label="`View or edit ${pet.name}`"
    class="flex w-full items-center gap-3 rounded-xl border border-warm-200 bg-white px-4 py-3 text-left hover:border-brand-300 focus-visible:outline-brand-700"
    @click="emit('edit', photoUrl)"
  >
    <ProfileAvatar
      :src="photoUrl"
      :initials="Array.from(pet.name)[0]?.toLocaleUpperCase() ?? ''"
      :alt="`Photo of ${pet.name}`"
      square
      class="size-11 text-base"
    />
    <span class="min-w-0 flex-1">
      <span class="block break-words text-sm font-bold">{{ pet.name }}</span>
      <span class="block break-words text-xs text-stone-600">{{ pet.species }}{{ pet.breed ? ` · ${pet.breed}` : '' }}</span>
    </span>
    <span class="text-stone-500" aria-hidden="true">›</span>
  </button>
</template>
