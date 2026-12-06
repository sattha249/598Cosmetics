// Mirrors the database schema in docs/superpowers/specs/2026-12-05-admin-backoffice-design.md

export type ProductType = 'BAG' | 'COSMETIC' | 'OTHER'
export type ProductStatus = 'ACTIVE' | 'INACTIVE'
export type BagCondition = 'N' | 'S' | 'A' | 'AB' | 'B' | 'C'
export type BagIncludedItem =
  | 'BOX'
  | 'DUST_BAG'
  | 'RECEIPT'
  | 'AUTH_CARD'
  | 'STRAP'
  | 'LOCK_KEY'
  | 'CERTIFICATE'
  | 'OTHER'
export type SalesChannel =
  | 'INSTAGRAM'
  | 'FACEBOOK'
  | 'LINE'
  | 'TIKTOK'
  | 'SHOPEE'
  | 'LAZADA'
  | 'WALK_IN'
  | 'OTHER'
export type OrderStatus = 'PENDING' | 'PAID' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED'
export type PaymentMethod = 'BANK_TRANSFER' | 'PROMPTPAY' | 'CREDIT_CARD' | 'COD' | 'CASH' | 'OTHER'
export type OrderSource = 'MANUAL' | 'IMPORT'

export interface Brand {
  id: number
  name: string
}

export interface ProductImage {
  id: number
  url: string
  publicId: string
  sortOrder: number
}

export interface BagDetails {
  model: string | null
  conditionGrade: BagCondition
  conditionNote: string | null
  serialNo: string | null
  color: string | null
  material: string | null
  size: string | null
  productionYear: number | null
  includedItems: BagIncludedItem[]
  authenticationNote: string | null
}

export interface CosmeticDetails {
  sizeLabel: string | null
  shade: string | null
  lotNo: string | null
  manufacturedAt: string | null // YYYY-MM-DD
  expiresAt: string | null // YYYY-MM-DD
  fdaNotificationNo: string | null
}

export interface Product {
  id: number
  sku: string
  type: ProductType
  name: string
  brand: Brand | null
  description: string | null
  price: number
  costPrice: number | null
  quantity: number
  status: ProductStatus
  images: ProductImage[]
  bag: BagDetails | null
  cosmetic: CosmeticDetails | null
  createdAt: string
  updatedAt: string
}

export interface Customer {
  id: number
  name: string
  phone: string | null
  email: string | null
  socialHandle: string | null
  address: string | null
  note: string | null
  createdAt: string
}

export interface CustomerSummary extends Customer {
  orderCount: number
  totalSpent: number
  lastOrderedAt: string | null
}

export interface OrderItem {
  id: number
  productId: number | null
  sku: string | null
  productName: string
  productType: ProductType
  brandName: string | null
  quantity: number
  unitPrice: number
  unitCost: number | null
  lineTotal: number
  imageUrl?: string | null
}

export interface Order {
  id: number
  orderNo: string
  customer: Pick<Customer, 'id' | 'name' | 'phone'> | null
  channel: SalesChannel
  status: OrderStatus
  orderedAt: string
  paidAt: string | null
  paymentMethod: PaymentMethod | null
  subtotal: number
  shippingFee: number
  total: number
  shippingName: string | null
  shippingPhone: string | null
  shippingAddress: string | null
  carrier: string | null
  trackingNo: string | null
  note: string | null
  source: OrderSource
  items: OrderItem[]
}

/** Input for creating/updating a product from the form */
export interface ProductInput {
  sku: string
  type: ProductType
  name: string
  brandName: string | null
  description: string | null
  price: number
  costPrice: number | null
  quantity: number
  status: ProductStatus
  images: Array<Pick<ProductImage, 'url' | 'publicId'>>
  bag: BagDetails | null
  cosmetic: CosmeticDetails | null
}

export interface Paginated<T> {
  items: T[]
  total: number
}
