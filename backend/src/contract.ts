/**
 * API contract: every request and response body the API sends or accepts.
 *
 * The frontend re-exports this file (frontend/src/lib/types.ts), so a change
 * here is type-checked on both sides. Keep it to types only: no runtime code
 * and no imports, because the frontend compiles it too.
 *
 * Conventions
 * - Money is a number in THB (stored as numeric(12,2)).
 * - Timestamps are ISO 8601 strings in UTC. Date-only values are 'YYYY-MM-DD'.
 * - Report periods are calendar days in Asia/Bangkok (UTC+7).
 * - Errors are { error: { code, message } } with a Thai message (ApiErrorBody).
 */

// ------------------------------------------------------------------ enums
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

// ------------------------------------------------------------------ errors
export interface ApiErrorBody {
  error: {
    code: 'VALIDATION_ERROR' | 'UNAUTHORIZED' | 'NOT_FOUND' | 'CONFLICT' | 'PAYLOAD_TOO_LARGE' | 'TOO_MANY_REQUESTS' | 'UNAVAILABLE' | 'INTERNAL'
    message: string
    /** VALIDATION_ERROR only: field path (e.g. "bag.productionYear") → message */
    fields?: Record<string, string>
  }
}

// ------------------------------------------------------------------ auth
/** POST /api/auth/login */
export interface LoginRequest {
  email: string
  password: string
}

export interface SessionUser {
  id: number
  name: string
  email: string
}

/** POST /api/auth/login → 200 */
export interface LoginResponse {
  /** Send as `Authorization: Bearer <token>` */
  token: string
  user: SessionUser
}

/** GET /api/auth/me → 200 */
export interface MeResponse {
  user: SessionUser
}

// ------------------------------------------------------------------ products
export interface Brand {
  id: number
  name: string
}

export interface ProductImage {
  id: number
  url: string
  publicId: string
  /** lowest = main image */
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
  /** sorted by sortOrder; the first one is the main image */
  images: ProductImage[]
  /** set when type = BAG */
  bag: BagDetails | null
  /** set when type = COSMETIC */
  cosmetic: CosmeticDetails | null
  createdAt: string
  updatedAt: string
}

/** GET /api/products — query string */
export interface ProductListQuery {
  search?: string
  type?: ProductType | 'ALL'
  /** SOLD_OUT = quantity 0, whatever the status */
  status?: ProductStatus | 'ALL' | 'SOLD_OUT'
}

/** GET /api/products/counts → 200 (deleted products are not counted) */
export type ProductCounts = Record<ProductType | 'ALL', number>

/** GET /api/products/suggest-sku?type= → 200 */
export interface SkuSuggestion {
  sku: string
}

/**
 * POST /api/products and PUT /api/products/:id — request body.
 * The brand is matched by name (case-insensitive) or created.
 * Images are saved in the order given; the first one is the main image.
 */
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
  /** required when type = BAG, ignored otherwise */
  bag: BagDetails | null
  /** required when type = COSMETIC, ignored otherwise */
  cosmetic: CosmeticDetails | null
}

/** POST /api/uploads/images (multipart, field "file") → 201 */
export interface UploadedImage {
  url: string
  publicId: string
}

// ------------------------------------------------------------------ customers & orders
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

/** Totals count every order except CANCELLED */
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
  /** main image of the linked product, if it still has one */
  imageUrl: string | null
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

/** Time-range presets; each ends at the end of today (Asia/Bangkok) */
export type RangePreset = '7d' | '30d' | '90d' | '12m' | 'ytd'
export type Granularity = 'day' | 'month'

export interface DateRange {
  /** inclusive, ISO */
  from: string
  /** exclusive, ISO */
  to: string
}

/** GET /api/orders — query string */
export interface OrderListQuery {
  range: RangePreset
  search?: string
  channel?: SalesChannel | 'ALL'
  status?: OrderStatus | 'ALL'
  /** page size, default 40, max 200 */
  limit?: number
  offset?: number
}

/** GET /api/orders → 200. Newest first. */
export interface OrderList {
  items: Order[]
  /** orders matching the filters, all pages */
  total: number
  range: DateRange
  /** over every page; revenue statuses only (PAID, SHIPPED, COMPLETED) */
  summary: {
    revenue: number
    itemsSold: number
  }
}

// ------------------------------------------------------------------ reports
/** Revenue statuses only. Revenue includes shipping; breakdowns use line totals. */
export interface Summary {
  revenue: number
  orderCount: number
  avgOrder: number
  itemsSold: number
  grossProfit: number
  /** share of line revenue that has a known unit cost (0–1) */
  costCoverage: number
}

export interface SeriesPoint {
  /** YYYY-MM-DD or YYYY-MM (Asia/Bangkok) */
  key: string
  /** start of the bucket, ISO */
  iso: string
  revenue: number
  orders: number
  byType: Record<ProductType, number>
}

export interface Share<K extends string = string> {
  key: K
  label: string
  value: number
  /** 0–1 */
  share: number
}

export interface TopProduct {
  key: string
  productId: number | null
  name: string
  brandName: string | null
  type: ProductType
  quantity: number
  revenue: number
}

/** GET /api/reports?range= → 200 */
export interface Report {
  range: DateRange
  granularity: Granularity
  summary: Summary
  /** change against the same-length period just before; null when that period is 0 */
  deltas: {
    revenue: number | null
    orderCount: number | null
    avgOrder: number | null
    grossProfit: number | null
  }
  series: SeriesPoint[]
  byType: Share<ProductType>[]
  byChannel: Share<SalesChannel>[]
  /** top 7 brands + "แบรนด์อื่น (n)" with key '__other' */
  byBrand: Share[]
  /** top 10 by revenue */
  topProducts: TopProduct[]
}

export interface StockSummary {
  /** SUM(quantity × cost price) */
  stockValue: number
  /** SUM(quantity × price) */
  retailValue: number
  /** ACTIVE with quantity > 0 */
  forSale: number
  /** every product that is not deleted */
  total: number
}

/** GET /api/dashboard?range= → 200 */
export interface Dashboard extends Report {
  stock: StockSummary
  /** non-bag ACTIVE products with quantity ≤ 2, lowest first */
  lowStock: Product[]
  /** in-stock cosmetics expiring within 60 days (or already expired), soonest first */
  expiring: Product[]
  /** latest 6 orders, any status */
  recentOrders: Order[]
}

export interface Paginated<T> {
  items: T[]
  total: number
}
