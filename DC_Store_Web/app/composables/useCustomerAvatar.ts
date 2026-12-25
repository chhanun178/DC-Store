import { useAuth } from '~/composables/auth/useAuth'
import { PROFILE_API } from '~/utils/customerProfile'

export function useCustomerAvatar() {
  const { user, authorizedFetch } = useAuth()
  const owner = computed(() => user.value?.role === 'CUSTOMER' ? user.value.id : null)
  const photo = useState<{ owner: string, url: string } | null>('customer-avatar', () => null)
  const revision = useState<number>('customer-avatar-revision', () => 0)
  const avatarUrl = computed(() => photo.value?.owner === owner.value ? photo.value.url : '')

  function refreshAvatar() {
    revision.value++
  }

  function watchAvatar() {
    watch([owner, revision], async ([id], _previous, onCleanup) => {
      photo.value = null
      if (!id) return

      const controller = new AbortController()
      let url: string | undefined
      onCleanup(() => {
        controller.abort()
        if (url) URL.revokeObjectURL(url)
      })

      try {
        const image = await authorizedFetch<Blob>(`${PROFILE_API}/avatar`, {
          responseType: 'blob',
          signal: controller.signal,
        })
        if (!controller.signal.aborted && owner.value === id) {
          url = URL.createObjectURL(image)
          photo.value = { owner: id, url }
        }
      } catch {
        // The account avatar shows initials when the photo is unavailable.
      }
    }, { immediate: true })
  }

  return { avatarUrl, refreshAvatar, watchAvatar }
}
