<script setup lang="ts">
import { useAuth } from '~/composables/auth/useAuth'

definePageMeta({
  layout: 'auth',
  middleware: ['guest'],
})

const route = useRoute()
const config = useRuntimeConfig()
const { login, loading } = useAuth()

const oauthErrorMessages: Record<string, string> = {
  google_not_configured:
    'Google Sign-In needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the backend .env.',
  vendor_google_blocked:
    'Google Sign-In is for Customers only. Vendor Partners must use their admin-provisioned email and password.',
  google_cancelled: 'Google Sign-In was cancelled.',
  google_state_invalid: 'Google Sign-In session expired. Please try again.',
  google_failed: 'Could not complete Google Sign-In. Please try again.',
}

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const initialError =
  typeof route.query.error === 'string'
    ? oauthErrorMessages[route.query.error] || ''
    : ''
const errorMessage = ref(initialError)
const infoMessage = ref(
  route.query.reset === 'success'
    ? 'Your password has been reset. Please sign in with your new password.'
    : '',
)

function handleGoogleSignIn() {
  const apiBase = (config.public.apiBase as string) || 'http://localhost:4000'
  sessionStorage.setItem('pm.oauthReturn', safeRedirectPath(route.query.redirect))
  window.location.href = `${apiBase}/api/v1/auth/google`
}

async function handleSubmit() {
  errorMessage.value = ''
  infoMessage.value = ''

  if (!email.value.trim() || !password.value) {
    errorMessage.value = 'Please enter both your email address and password.'
    return
  }

  try {
    const res = await login({
      email: email.value.trim(),
      password: password.value,
    })

    const defaultRoute = res.user.role === 'VENDOR' ? '/vendor/dashboard' : '/'
    const target = safeRedirectPath(route.query.redirect, defaultRoute)
    await navigateTo(res.user.role === 'VENDOR' && (target === '/' || target.includes('resume=')) ? defaultRoute : target)
  } catch (error: unknown) {
    const fetchErr = error as {
      data?: {
        message?: string | string[]
        requiresOtpVerification?: boolean
        email?: string
      }
      message?: string
    }
    if (fetchErr?.data?.requiresOtpVerification) {
      await navigateTo({
        path: '/auth/verify-otp',
        query: { redirect: route.query.redirect, email: fetchErr.data.email || email.value.trim() },
      })
      return
    }
    const rawMsg = fetchErr?.data?.message
    if (Array.isArray(rawMsg)) {
      errorMessage.value = rawMsg[0] || 'Unable to sign in.'
    } else {
      errorMessage.value =
        rawMsg || 'Invalid email or password. Please check your credentials.'
    }
  }
}
</script>

<template>
  <main class="flex flex-1 items-center justify-center p-4">
    <section v-reveal class="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-warm-200 bg-white shadow-card lg:grid-cols-2">
      <div class="hidden p-3 lg:flex"><AuthShowcasePanel v-reveal="'image'" mode="customer" fit /></div>
      <div class="space-y-5 p-6 sm:p-9">
        <NuxtLink to="/" class="text-sm font-semibold text-brand-700">← Marketplace</NuxtLink>
        <h1 class="text-3xl font-bold text-stone-900">Welcome back</h1>
        <p v-if="errorMessage" role="alert" class="text-sm text-red-700">{{ errorMessage }}</p>
        <p v-if="infoMessage" role="status" class="text-sm text-stone-600">{{ infoMessage }}</p>
        <form class="grid gap-4" @submit.prevent="handleSubmit">
          <label class="grid gap-1 text-sm font-semibold">Email address
            <input v-model.trim="email" type="email" required autocomplete="username" maxlength="254" class="rounded-xl border border-warm-300 px-3 py-3">
          </label>
          <label class="grid gap-1 text-sm font-semibold">Password
            <input v-model="password" :type="showPassword ? 'text' : 'password'" required autocomplete="current-password" maxlength="72" class="rounded-xl border border-warm-300 px-3 py-3">
          </label>
          <div class="flex justify-between gap-3 text-sm">
            <label><input v-model="showPassword" type="checkbox"> Show password</label>
            <NuxtLink :to="{ path: '/auth/forgot-password', query: { redirect: route.query.redirect } }" class="text-brand-700">Forgot password?</NuxtLink>
          </div>
          <button class="rounded-xl bg-brand-600 p-3 font-bold text-white disabled:opacity-50" :disabled="loading">{{ loading ? 'Signing in…' : 'Sign in' }}</button>
        </form>
        <button type="button" class="flex w-full items-center justify-center gap-2.5 rounded-xl border border-warm-300 p-3 text-sm font-semibold" @click="handleGoogleSignIn">
          <svg class="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
            <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
          </svg>
          <span>Continue with Google as a customer</span>
        </button>
        <NuxtLink :to="{ path: '/auth/register', query: { redirect: route.query.redirect } }" class="block text-center text-sm font-bold text-brand-700">Create a customer account</NuxtLink>
      </div>
    </section>
  </main>
</template>
