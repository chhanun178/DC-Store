import type { MaybeRefOrGetter } from 'vue'
import type { CatalogPage, CatalogProductDetails, CatalogQuery } from '~/types/catalog'

const path = '/api/v1/products'

export function useCatalog() {
  const options = {
    baseURL: useRuntimeConfig().public.apiBase,
    cache: 'no-store',
    retry: 0,
  } as const

  return {
    list: (query: MaybeRefOrGetter<Partial<CatalogQuery>>) => useLazyFetch<CatalogPage>(path, {
      ...options,
      query: computed(() => {
        const filters = toValue(query)
        return { ...filters, category: filters.category || undefined }
      }),
    }),
    detail: (id: MaybeRefOrGetter<string>) => useLazyFetch<CatalogProductDetails>(
      () => `${path}/${encodeURIComponent(toValue(id))}`,
      options,
    ),
  }
}
