<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'
import type {
  AccountDetails,
  CustomerAddress,
  CustomerPet,
  ProfileEditor,
  ProfileEditResult,
} from '~/types/customer-profile'
import { PROFILE_API } from '~/utils/customerProfile'
import { apiErrorMessage } from '~/utils/shoppingApi'

interface Field {
  key: string
  label: string
  optional?: boolean
  type?: 'tel' | 'date'
  autocomplete?: string
}

const props = defineProps<{ editor: ProfileEditor; photoUrl?: string }>()
const emit = defineEmits<{ close: [], saved: [ProfileEditResult] }>()
const { authorizedFetch, initials, user, isAuthenticated } = useAuth()

const fieldsByKind: Record<ProfileEditor['kind'], Field[]> = {
  profile: [
    { key: 'fullName', label: 'Full name', autocomplete: 'name' },
    { key: 'phone', label: 'Phone number', optional: true, type: 'tel', autocomplete: 'tel' },
  ],
  pet: [
    { key: 'name', label: 'Pet name' },
    { key: 'species', label: 'Species' },
    { key: 'breed', label: 'Breed', optional: true },
    { key: 'birthDate', label: 'Date of birth', optional: true, type: 'date' },
  ],
  address: [
    { key: 'label', label: 'Address label' },
    { key: 'recipient', label: 'Recipient name', autocomplete: 'shipping name' },
    { key: 'line1', label: 'Street address', autocomplete: 'shipping address-line1' },
    { key: 'line2', label: 'Apartment or unit', optional: true, autocomplete: 'shipping address-line2' },
    { key: 'city', label: 'City', autocomplete: 'shipping address-level2' },
    { key: 'region', label: 'State or province', optional: true, autocomplete: 'shipping address-level1' },
    { key: 'postalCode', label: 'Postal code', optional: true, autocomplete: 'shipping postal-code' },
    { key: 'country', label: 'Country', autocomplete: 'shipping country-name' },
  ],
}

const { editor } = props
const fields = fieldsByKind[editor.kind]
const existing: Record<string, string | boolean | null> = { ...editor.value }
const values = reactive<Record<string, string>>(
  Object.fromEntries(fields.map(({ key }) => {
    const value = existing[key]
    return [key, typeof value === 'string' ? value : '']
  })),
)
const title = editor.kind === 'profile'
  ? 'Edit Profile'
  : `${editor.value ? 'Edit' : 'Add'} ${editor.kind === 'pet' ? 'Pet' : 'Address'}`
const owner = user.value?.id
const dialog = ref<HTMLDialogElement>()
const photoInput = ref<HTMLInputElement>()
const photoFile = ref<File>()
const previewUrl = ref('')
const saving = ref(false)
const errors = ref<Record<string, string>>({})
const errorMessage = ref('')
const photoTypes = ['image/jpeg', 'image/png', 'image/webp']
const photoLimit = 2 * 1024 * 1024
const photoLabel = editor.kind === 'pet' ? 'Pet photo' : 'Profile photo'
const photoField = editor.kind === 'pet' ? 'photo' : 'avatar'
const previewInitials = computed(() => editor.kind === 'pet'
  ? (Array.from(values.name?.trim() ?? '')[0]?.toLocaleUpperCase() ?? '')
  : initials.value)

onMounted(() => dialog.value?.showModal())

watch(photoFile, (file, _previous, onCleanup) => {
  previewUrl.value = ''
  if (!file) return

  const url = URL.createObjectURL(file)
  previewUrl.value = url
  onCleanup(() => URL.revokeObjectURL(url))
})

function selectPhoto(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  delete errors.value.photo
  if (!photoTypes.includes(file.type) || !file.size || file.size > photoLimit) {
    photoFile.value = undefined
    input.value = ''
    errors.value.photo = 'Choose a JPEG, PNG, or WebP image up to 2 MB.'
    return
  }
  photoFile.value = file
}

function discardPhoto() {
  photoFile.value = undefined
  if (photoInput.value) photoInput.value.value = ''
  delete errors.value.photo
  photoInput.value?.focus()
}

function previewFailed() {
  if (previewUrl.value && photoFile.value) {
    errors.value.photo = 'This file could not be opened as an image.'
  }
}

function close() {
  dialog.value?.close()
  emit('close')
}

function photoBody(values: Record<string, string | null>) {
  if (!photoFile.value) return values

  const form = new FormData()
  for (const [key, value] of Object.entries(values)) form.append(key, value ?? '')
  form.append(photoField, photoFile.value)
  return form
}

async function save() {
  if (saving.value || !owner || owner !== user.value?.id) return
  if (errors.value.photo) {
    photoInput.value?.focus()
    return
  }
  saving.value = true
  errors.value = {}
  errorMessage.value = ''

  try {
    const body = Object.fromEntries(fields.map(({ key }) => [key, values[key]?.trim() ?? '']))
    let result: ProfileEditResult

    if (editor.kind === 'profile') {
      const value = await authorizedFetch<AccountDetails>(PROFILE_API, { method: 'PATCH', body: photoBody(body) })
      result = { kind: 'profile', value }
    } else {
      const resource = editor.kind === 'pet' ? 'pets' : 'addresses'
      const path = `${PROFILE_API}/${resource}${editor.value ? `/${editor.value.id}` : ''}`
      const options = { method: editor.value ? 'PATCH' as const : 'POST' as const, body }
      if (editor.kind === 'pet') {
        const value = await authorizedFetch<CustomerPet>(path, {
          ...options,
          body: photoBody({ ...body, birthDate: body.birthDate || null }),
        })
        result = { kind: 'pet', value }
      } else {
        const value = await authorizedFetch<CustomerAddress>(path, options)
        result = { kind: 'address', value }
      }
    }

    if (owner === user.value?.id) {
      emit('saved', result)
      close()
    }
  } catch (error: unknown) {
    if (!isAuthenticated.value) {
      close()
      await navigateTo({ path: '/auth/login', query: { redirect: '/profile' } })
      return
    }

    const messages = (error as { data?: { message?: unknown } })?.data?.message
    if (Array.isArray(messages)) {
      for (const message of messages) {
        if (typeof message !== 'string') continue
        if (editor.kind !== 'address' && message.startsWith(`${photoField} `)) {
          errors.value.photo = `${photoLabel}${message.slice(photoField.length)}`
          continue
        }
        const field = fields.find(({ key }) => message.startsWith(`${key} `))
        if (field && !errors.value[field.key]) {
          const detail = message.slice(field.key.length)
          errors.value[field.key] = `${field.label}${detail}`
        }
      }
    }

    if (!Object.keys(errors.value).length) {
      errorMessage.value = apiErrorMessage(error, 'Your changes could not be saved. Try again.')
    }
  } finally {
    saving.value = false
  }

  const firstInvalid = fields.find(({ key }) => errors.value[key])
  if (firstInvalid || errors.value.photo) {
    await nextTick()
    if (firstInvalid) dialog.value?.querySelector<HTMLInputElement>(`[name="${firstInvalid.key}"]`)?.focus()
    else photoInput.value?.focus()
  }
}
</script>

<template>
  <dialog
    ref="dialog"
    aria-labelledby="profile-editor-title"
    class="pm-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-warm-200 bg-white p-5 text-stone-900 shadow-xl backdrop:bg-stone-900/45 sm:p-6"
    @cancel.prevent="!saving && close()"
  >
    <form novalidate @submit.prevent="save">
      <h2 id="profile-editor-title" class="text-lg font-bold">{{ title }}</h2>
      <div class="mt-4 grid gap-3 sm:grid-cols-2">
        <div v-if="editor.kind !== 'address'" class="flex flex-wrap items-start gap-3 sm:col-span-2">
          <ProfileAvatar
            :src="previewUrl || photoUrl"
            :initials="previewInitials"
            :alt="`${photoLabel} preview`"
            :square="editor.kind === 'pet'"
            class="size-14 text-xl"
            @image-error="previewFailed"
          />
          <div class="min-w-0 grow basis-56">
            <label for="editor-photo" class="mb-1 block text-xs font-bold text-stone-700">{{ photoLabel }}</label>
            <input
              id="editor-photo"
              ref="photoInput"
              type="file"
              :accept="photoTypes.join(',')"
              :disabled="saving"
              :aria-invalid="Boolean(errors.photo)"
              :aria-describedby="errors.photo ? 'editor-photo-help editor-photo-error' : 'editor-photo-help'"
              class="block w-full min-w-0 text-sm text-stone-700 file:mr-2 file:cursor-pointer file:rounded-lg file:border-0 file:bg-brand-100 file:px-3 file:py-2 file:text-sm file:font-bold file:text-brand-900 focus-visible:outline-brand-600 disabled:opacity-50"
              @change="selectPhoto"
            >
            <p id="editor-photo-help" class="mt-1 text-xs text-stone-600">JPEG, PNG, or WebP, up to 2 MB.</p>
            <p v-if="errors.photo" id="editor-photo-error" role="alert" class="mt-1 text-xs font-medium text-red-700">{{ errors.photo }}</p>
            <button
              v-if="photoFile || errors.photo"
              type="button"
              :disabled="saving"
              class="mt-1 rounded py-1 text-xs font-bold text-brand-800 enabled:hover:underline disabled:opacity-50"
              @click="discardPhoto"
            >
              Discard photo selection
            </button>
          </div>
        </div>
        <div v-if="editor.kind === 'profile'" class="min-w-0 sm:col-span-2">
          <p class="text-xs font-bold text-stone-700">Email</p>
          <p class="break-words text-sm text-stone-600">{{ editor.value.email }}</p>
        </div>
        <div v-for="(field, index) in fields" :key="field.key" class="min-w-0" :class="{ 'sm:col-span-2': editor.kind !== 'address' || field.key.startsWith('line') }">
          <label :for="`profile-field-${field.key}`" class="mb-1 block text-xs font-bold text-stone-700">
            {{ field.label }}
            <span v-if="field.optional" class="font-normal text-stone-500">(optional)</span>
          </label>
          <input
            :id="`profile-field-${field.key}`"
            v-model="values[field.key]"
            :name="field.key"
            :type="field.type ?? 'text'"
            :autocomplete="field.autocomplete"
            :autofocus="index === 0"
            :required="!field.optional"
            :disabled="saving"
            :aria-invalid="Boolean(errors[field.key])"
            :aria-describedby="errors[field.key] ? `profile-error-${field.key}` : undefined"
            class="block min-h-10 w-full min-w-0 rounded-lg border border-warm-300 bg-white px-3 py-2 text-base focus-visible:outline-brand-600 sm:text-sm"
            :class="{ 'border-red-600': errors[field.key] }"
          >
          <p v-if="errors[field.key]" :id="`profile-error-${field.key}`" class="mt-1 text-xs font-medium text-red-700">
            {{ errors[field.key] }}
          </p>
        </div>
      </div>
      <p v-if="errorMessage" class="mt-4 text-sm text-red-700" role="alert">{{ errorMessage }}</p>
      <div class="mt-5 flex flex-wrap justify-end gap-2">
        <UiBaseButton :disabled="saving" @click="close">Cancel</UiBaseButton>
        <UiBaseButton type="submit" variant="primary" :disabled="saving">
          {{ saving ? 'Saving…' : 'Save changes' }}
        </UiBaseButton>
      </div>
    </form>
  </dialog>
</template>
