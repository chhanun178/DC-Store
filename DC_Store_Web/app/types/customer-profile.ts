export interface AccountDetails {
  fullName: string
  email: string
  phone: string | null
  joinedAt: string
  avatarVersion: string | null
}

export interface CustomerPet {
  id: string
  name: string
  species: string
  breed: string
  birthDate: string | null
  photoVersion: string | null
}

export interface CustomerAddress {
  id: string
  label: string
  recipient: string
  line1: string
  line2: string
  city: string
  region: string
  postalCode: string
  country: string
  isDefault: boolean
}

export type CustomerOrderStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded'

export interface CustomerOrder {
  id: string
  orderNumber: string
  status: CustomerOrderStatus
  totalCents: number
  placedAt: string
}

export interface CustomerOrderDetails extends CustomerOrder {
  items: { name: string, quantity: number, lineTotalCents: number }[]
}

export interface CustomerOrderPage {
  orders: CustomerOrder[]
  hasMore: boolean
}

export interface CustomerProfileData {
  profile: AccountDetails
  pets: CustomerPet[]
  addresses: CustomerAddress[]
  recentOrders: CustomerOrder[]
}

export type ProfileEditor =
  | { kind: 'profile', value: AccountDetails }
  | { kind: 'pet', value?: CustomerPet, photoUrl?: string }
  | { kind: 'address', value?: CustomerAddress }

export type ProfileEditResult =
  | { kind: 'profile', value: AccountDetails }
  | { kind: 'pet', value: CustomerPet }
  | { kind: 'address', value: CustomerAddress }
