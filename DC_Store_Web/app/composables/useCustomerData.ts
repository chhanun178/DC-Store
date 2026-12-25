import type { MaybeRefOrGetter } from 'vue'
import { useAuth } from '~/composables/auth/useAuth'
import { apiErrorMessage } from '~/utils/shoppingApi'

export function useCustomerData<T>(path: MaybeRefOrGetter<string>, fallback: string) {
  const { authorizedFetch, user, isAuthenticated } = useAuth()
  const route = useRoute()
  const router = useRouter()
  const data = ref<T>()
  const error = ref('')
  const loading = ref(true)
  let request: AbortController | undefined

  async function load() {
    request?.abort()
    data.value = undefined
    error.value = ''
    loading.value = true
    const owner = user.value?.id
    if (!owner) return

    const currentPath = route.fullPath
    const current = new AbortController()
    request = current

    try {
      const result = await authorizedFetch<T>(toValue(path), { signal: current.signal })
      if (!current.signal.aborted && user.value?.id === owner) data.value = result
    } catch (cause: unknown) {
      const status = (cause as { statusCode?: number })?.statusCode
      if (status === 401 && !isAuthenticated.value && router.currentRoute.value.fullPath === currentPath) {
        await router.replace({ path: '/auth/login', query: { redirect: currentPath } })
        return
      }
      if (current.signal.aborted) return
      error.value = apiErrorMessage(cause, fallback)
    } finally {
      if (!current.signal.aborted) loading.value = false
    }
  }

  onMounted(() => {
    watch([() => user.value?.id, () => toValue(path)], load, { immediate: true })
  })
  onScopeDispose(() => request?.abort())

  return { data, error, loading, load }
}
