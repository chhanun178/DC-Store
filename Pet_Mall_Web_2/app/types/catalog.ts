import type { ListingType, PetType, ProductSort } from '~/types/products'

export type CatalogSort = Exclude<ProductSort, 'stock'>

export interface CatalogProduct {
  id: string
  name: string
  subtitle: string
  type: ListingType
  category: string
  priceCents: number
  imageUrl: string | null
  inStock: boolean
  sellerName: string
}

export interface CatalogProductDetails extends CatalogProduct {
  description: string
  petType: PetType
}

export interface CatalogQuery {
  search: string
  category: string
  sort: CatalogSort
  page: number
  type?: ListingType | 'all'
  petType?: PetType
  pageSize?: number
}

export interface CatalogPage {
  items: CatalogProduct[]
  categories: string[]
  total: number
  page: number
  pageSize: number
}
