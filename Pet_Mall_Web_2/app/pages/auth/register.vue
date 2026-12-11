<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'

definePageMeta({
  layout: 'auth',
  middleware: ['guest'],
  fitViewport: true,
})

const route = useRoute()
const router = useRouter()
const browseTarget = computed(() => {
  const target = router.resolve(safeRedirectPath(route.query.redirect))
  const { resume, compose, ...query } = target.query
  return { path: target.path, query, hash: target.hash }
})
const config = useRuntimeConfig()
const { registerCustomer, loading } = useAuth()

function handleGoogleSignIn() {
  const apiBase = (config.public.apiBase as string) || 'http://localhost:4000'
  sessionStorage.setItem('pm.oauthReturn', safeRedirectPath(route.query.redirect))
  window.location.href = `${apiBase}/api/v1/auth/google`
}

const fullName = ref('')
const email = ref('')
const phone = ref('')
const password = ref('')
const confirmPassword = ref('')
const agreeTerms = ref(false)
const showPassword = ref(false)
const errorMessage = ref('')
const infoMessage = ref('')

const passwordValid = computed(
  () =>
    password.value.length >= 8 &&
    /[A-Z]/.test(password.value) &&
    /[0-9]/.test(password.value),
)

async function handleSubmit() {
  errorMessage.value = ''
  infoMessage.value = ''

  if (!fullName.value.trim() || !email.value.trim()) {
    errorMessage.value = 'Please fill in your full name and email address.'
    return
  }

  if (!passwordValid.value) {
    errorMessage.value =
      'Password must be at least 8 characters with 1 uppercase letter and 1 number.'
    return
  }

  if (password.value !== confirmPassword.value) {
    errorMessage.value = 'Passwords do not match.'
    return
  }

  if (!agreeTerms.value) {
    errorMessage.value = 'Please accept the Terms of Service and Privacy Policy.'
    return
  }

  try {
    const res = await registerCustomer({
      fullName: fullName.value.trim(),
      email: email.value.trim(),
      phone: phone.value.trim() || undefined,
      password: password.value,
    })

    await navigateTo({
      path: '/auth/verify-otp',
      query: { redirect: route.query.redirect, email: res.email },
    })
  } catch (error: unknown) {
    const fetchErr = error as {
      data?: { message?: string | string[] }
      message?: string
    }
    const rawMsg = fetchErr?.data?.message
    if (Array.isArray(rawMsg)) {
      errorMessage.value = rawMsg[0] || 'Unable to create account.'
    } else {
      errorMessage.value =
        rawMsg || 'Could not create your customer account. Please try again.'
    }
  }
}
</script>

<template>
  <main class="flex-1 min-h-0 flex items-center justify-center p-3 sm:p-5 lg:p-6 [@media(max-height:640px)]:p-2">
    <section v-reveal
      class="flex w-full max-w-[1040px] max-h-full bg-white rounded-[28px] [@media(max-height:640px)]:rounded-2xl border border-warm-200 shadow-[0_12px_40px_rgba(41,37,36,0.06)] overflow-hidden"
    >
      <!-- Left Showcase Panel (Desktop) -->
      <div class="hidden lg:flex w-1/2 shrink-0 p-3">
        <AuthShowcasePanel v-reveal="'image'" mode="customer" fit />
      </div>

      <!-- Crisp Vertical Separator Line -->
      <div class="hidden lg:block w-px shrink-0 bg-warm-200 my-8" aria-hidden="true" />

      <!-- Right Form Column -->
      <div class="no-scrollbar flex-1 min-w-0 overflow-y-auto [&>*]:shrink-0 overscroll-contain flex flex-col justify-center px-5 py-5 sm:px-8 sm:py-7 lg:px-10 [@media(max-height:759px)]:py-4 [@media(max-height:759px)]:sm:py-5">
        <!-- Top Bar: Back + Brand / Badge -->
        <div class="flex items-center justify-between gap-3 mb-4 [@media(max-height:759px)]:mb-3">
          <div class="flex items-center gap-2.5 min-w-0">
            <NuxtLink
              :to="{ path: '/auth/login', query: { redirect: route.query.redirect } }"
              class="w-10 h-10 shrink-0 rounded-full border border-warm-200 flex items-center justify-center text-stone-600 hover:bg-warm-50 hover:text-stone-900 transition-colors"
              aria-label="Back to sign in"
            >
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </NuxtLink>
            <NuxtLink to="/" class="lg:hidden inline-flex items-center gap-2 text-stone-900 min-w-0">
              <span class="w-8 h-8 shrink-0 rounded-xl bg-brand-600 text-white flex items-center justify-center">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <circle cx="7.5" cy="8.5" r="2" />
                  <circle cx="12" cy="6.5" r="2" />
                  <circle cx="16.5" cy="8.5" r="2" />
                  <path d="M12 11.2c-2.9 0-5.2 2.1-5.2 4.6 0 1.5 1.2 2.7 2.8 2.7.9 0 1.6-.3 2.4-.3s1.5.3 2.4.3c1.6 0 2.8-1.2 2.8-2.7 0-2.5-2.3-4.6-5.2-4.6z" />
                </svg>
              </span>
              <span class="text-base font-bold tracking-tight truncate">Pet Mall</span>
            </NuxtLink>
          </div>
        </div>

        <!-- Heading -->
        <div class="mb-4 [@media(max-height:759px)]:mb-3">
          <h1 class="text-2xl sm:text-[26px] [@media(max-height:759px)]:text-xl font-bold tracking-tight text-stone-900">
            Create your account
          </h1>
          <p class="mt-1 text-sm text-stone-500 [@media(max-height:640px)]:hidden">
            Shop curated nutrition, essentials, and local grooming care.
          </p>
        </div>

        <!-- Error / Info Banners -->
        <div
          v-if="errorMessage"
          role="alert"
          class="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-sm text-red-700"
        >
          {{ errorMessage }}
        </div>
        <div
          v-if="infoMessage"
          role="status"
          class="mb-3 rounded-xl border border-warm-300 bg-warm-50 px-3.5 py-2 text-sm text-stone-700"
        >
          {{ infoMessage }}
        </div>

        <!-- Registration Form -->
        <div v-if="route.query.redirect" class="mb-3 text-sm text-stone-700">
            Create a customer account to continue and save your changes.
            <NuxtLink :to="browseTarget" class="font-semibold text-brand-700 hover:underline">Continue browsing</NuxtLink>
          </div>
          <form class="space-y-3 [@media(max-height:759px)]:space-y-2.5" @submit.prevent="handleSubmit">
          <div class="grid grid-cols-2 gap-3">
            <div class="min-w-0">
              <label for="reg-name" class="block text-[13px] font-medium text-stone-700 mb-1">Full name</label>
              <input
                id="reg-name"
                v-model="fullName"
                type="text"
                autocomplete="name"
                required
                minlength="2"
                maxlength="100"
                placeholder="Alex Rivera"
                class="w-full h-11 [@media(max-height:759px)]:h-10 px-3.5 rounded-xl border border-warm-200 bg-white text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
            <div class="min-w-0">
              <label for="reg-phone" class="block text-[13px] font-medium text-stone-700 mb-1 truncate">
                Phone <span class="text-stone-400 font-normal">(optional)</span>
              </label>
              <input
                id="reg-phone"
                v-model="phone"
                type="tel"
                autocomplete="tel"
                maxlength="25"
                placeholder="+1 555 234 5678"
                class="w-full h-11 [@media(max-height:759px)]:h-10 px-3.5 rounded-xl border border-warm-200 bg-white text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
          </div>

          <div>
            <label for="reg-email" class="block text-[13px] font-medium text-stone-700 mb-1">Email address</label>
            <input
              id="reg-email"
              v-model="email"
              type="email"
              autocomplete="email"
              required
              maxlength="254"
              placeholder="you@example.com"
              class="w-full h-11 [@media(max-height:759px)]:h-10 px-3.5 rounded-xl border border-warm-200 bg-white text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="min-w-0">
              <label for="reg-password" class="block text-[13px] font-medium text-stone-700 mb-1">Password</label>
              <div class="relative">
                <input
                  id="reg-password"
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  autocomplete="new-password"
                  required
                  minlength="8"
                  maxlength="72"
                  placeholder="8+ characters"
                  aria-describedby="reg-password-hint"
                  class="w-full h-11 [@media(max-height:759px)]:h-10 pl-3.5 pr-10 rounded-xl border border-warm-200 bg-white text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15"
                />
                <button
                  type="button"
                  class="absolute inset-y-0 right-1 px-2 flex items-center text-stone-400 hover:text-stone-700"
                  :aria-label="showPassword ? 'Hide password' : 'Show password'"
                  @click="showPassword = !showPassword"
                >
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
              </div>
            </div>
            <div class="min-w-0">
              <label for="reg-confirm" class="block text-[13px] font-medium text-stone-700 mb-1">Confirm</label>
              <input
                id="reg-confirm"
                v-model="confirmPassword"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="new-password"
                required
                minlength="8"
                maxlength="72"
                placeholder="Repeat password"
                class="w-full h-11 [@media(max-height:759px)]:h-10 px-3.5 rounded-xl border border-warm-200 bg-white text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15"
              />
            </div>
          </div>

          <p id="reg-password-hint" class="text-[11px] text-stone-400 [@media(max-height:759px)]:sr-only">
            Use 8+ characters with at least 1 uppercase letter and 1 number.
          </p>

          <label class="flex items-start gap-2.5 text-xs text-stone-600 cursor-pointer select-none">
            <input
              v-model="agreeTerms"
              type="checkbox"
              class="mt-0.5 w-4 h-4 shrink-0 rounded border-warm-300 accent-brand-600"
            />
            <span>I agree to the Terms of Service and Privacy Policy.</span>
          </label>

          <button
            type="submit"
            :disabled="loading"
            class="w-full h-11 rounded-xl bg-brand-600 hover:bg-brand-700 text-sm font-semibold text-white transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {{ loading ? 'Creating account...' : 'Create Customer Account' }}
          </button>
        </form>

        <!-- Separator + Google -->
        <div class="relative my-4 [@media(max-height:759px)]:my-3 flex items-center">
          <div class="flex-grow border-t border-warm-200" />
          <span class="mx-3 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Or continue with
          </span>
          <div class="flex-grow border-t border-warm-200" />
        </div>

        <button
          type="button"
          class="w-full h-11 [@media(max-height:759px)]:h-10 rounded-xl border border-warm-200 bg-white hover:bg-warm-50 text-sm font-semibold text-stone-800 transition-colors flex items-center justify-center gap-2.5"
          @click="handleGoogleSignIn"
        >
          <svg class="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
            <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
          </svg>
          <span>Continue with Google</span>
        </button>

        <p class="mt-4 [@media(max-height:759px)]:mt-3 text-center text-xs text-stone-500">
          Already have an account?
          <NuxtLink :to="{ path: '/auth/login', query: { redirect: route.query.redirect } }" class="font-semibold text-brand-600 hover:underline ml-1">Sign in</NuxtLink>
        </p>
      </div>
    </section>
  </main>
</template>
