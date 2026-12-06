/**
 * Data access layer. Every screen goes through these functions.
 * Today they read the in-memory mock store; when the Express backend exists,
 * swap each body for a fetch to the API — the signatures stay the same.
 */
import {
  byBrand,
  byChannel,
  byType,
  delta,
  granularityFor,
  previousRange,
  rangeFromPreset,
  revenueOrders,
  summarize,
  timeSeries,
  topProducts,
  type DateRange,
  type RangePreset,
} from '@/lib/analytics'
import { CHANNEL_LABEL, EXPIRY_WARNING_DAYS, LOW_STOCK_THRESHOLD, PRODUCT_TYPE_LABEL } from '@/lib/constants'
import { daysUntil } from '@/lib/format'
import type {
  Brand,
  CustomerSummary,
  Order,
  OrderStatus,
  Product,
  ProductInput,
  ProductStatus,
  ProductType,
  SalesChannel,
} from '@/lib/types'
import { brands, customers, deletedProductIds, nextSku, orders, products } from '@/mocks/data'

const latency = (ms = 220) => new Promise((r) => setTimeout(r, ms + Math.random() * 120))
const clone = <T,>(v: T): T => structuredClone(v)

// ------------------------------------------------------------------ auth
export interface SessionUser {
  id: number
  name: string
  email: string
}

export async function login(email: string, password: string): Promise<{ token: string; user: SessionUser }> {
  await latency(500)
  if (!email.includes('@') || password.length < 4) {
    throw new Error('อีเมลหรือรหัสผ่านไม่ถูกต้อง')
  }
  return { token: `mock.${btoa(email)}`, user: { id: 1, name: 'ผู้ดูแลร้าน', email } }
}

// ------------------------------------------------------------------ products
export interface ProductFilters {
  search?: string
  type?: ProductType | 'ALL'
  status?: ProductStatus | 'ALL' | 'SOLD_OUT'
}

const liveProducts = () => products.filter((p) => !deletedProductIds.has(p.id))

export async function listProducts(f: ProductFilters = {}): Promise<Product[]> {
  await latency()
  const q = f.search?.trim().toLowerCase()
  return clone(
    liveProducts()
      .filter((p) => !f.type || f.type === 'ALL' || p.type === f.type)
      .filter((p) => {
        if (!f.status || f.status === 'ALL') return true
        if (f.status === 'SOLD_OUT') return p.quantity === 0
        return p.status === f.status
      })
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand?.name.toLowerCase().includes(q),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  )
}

export async function productCounts(): Promise<Record<ProductType | 'ALL', number>> {
  await latency(80)
  const live = liveProducts()
  return {
    ALL: live.length,
    BAG: live.filter((p) => p.type === 'BAG').length,
    COSMETIC: live.filter((p) => p.type === 'COSMETIC').length,
    OTHER: live.filter((p) => p.type === 'OTHER').length,
  }
}

export async function getProduct(id: number): Promise<Product> {
  await latency()
  const p = liveProducts().find((x) => x.id === id)
  if (!p) throw new Error('ไม่พบสินค้า')
  return clone(p)
}

export async function listBrands(): Promise<Brand[]> {
  await latency(60)
  return clone([...brands].sort((a, b) => a.name.localeCompare(b.name)))
}

function resolveBrand(name: string | null): Brand | null {
  const n = name?.trim()
  if (!n) return null
  const found = brands.find((b) => b.name.toLowerCase() === n.toLowerCase())
  if (found) return found
  const created = { id: brands.length + 1, name: n }
  brands.push(created)
  return created
}

function applyInput(target: Product, input: ProductInput) {
  target.sku = input.sku.trim() || target.sku
  target.name = input.name.trim()
  target.brand = resolveBrand(input.brandName)
  target.description = input.description?.trim() || null
  target.price = input.price
  target.costPrice = input.costPrice
  target.quantity = input.quantity
  target.status = input.status
  target.images = input.images.map((img, i) => ({ id: i + 1, url: img.url, publicId: img.publicId, sortOrder: i }))
  target.bag = target.type === 'BAG' ? input.bag : null
  target.cosmetic = target.type === 'COSMETIC' ? input.cosmetic : null
  target.updatedAt = new Date().toISOString()
}

export async function suggestSku(type: ProductType): Promise<string> {
  await latency(40)
  return nextSku(type)
}

export async function createProduct(input: ProductInput): Promise<Product> {
  await latency(450)
  if (products.some((p) => p.sku === input.sku.trim())) throw new Error(`รหัสสินค้า ${input.sku} มีอยู่แล้ว`)
  const now = new Date().toISOString()
  const p: Product = {
    id: Math.max(...products.map((x) => x.id)) + 1,
    sku: input.sku,
    type: input.type,
    name: '',
    brand: null,
    description: null,
    price: 0,
    costPrice: null,
    quantity: 0,
    status: 'ACTIVE',
    images: [],
    bag: null,
    cosmetic: null,
    createdAt: now,
    updatedAt: now,
  }
  applyInput(p, input)
  products.push(p)
  return clone(p)
}

export async function updateProduct(id: number, input: ProductInput): Promise<Product> {
  await latency(450)
  const p = liveProducts().find((x) => x.id === id)
  if (!p) throw new Error('ไม่พบสินค้า')
  if (products.some((x) => x.id !== id && x.sku === input.sku.trim())) throw new Error(`รหัสสินค้า ${input.sku} มีอยู่แล้ว`)
  applyInput(p, input)
  return clone(p)
}

/** Soft delete (sets deleted_at on the backend) */
export async function deleteProduct(id: number): Promise<void> {
  await latency(350)
  deletedProductIds.add(id)
}

/** Mock upload — the backend will send the file to Cloudinary and return its url + public_id */
export async function uploadImage(file: File): Promise<{ url: string; publicId: string }> {
  await latency(600)
  return { url: URL.createObjectURL(file), publicId: `local/${crypto.randomUUID()}` }
}

// ------------------------------------------------------------------ orders (read-only)
export interface OrderFilters {
  range: DateRange
  search?: string
  channel?: SalesChannel | 'ALL'
  status?: OrderStatus | 'ALL'
}

const withImages = (o: Order): Order => ({
  ...o,
  items: o.items.map((it) => ({
    ...it,
    imageUrl: it.productId ? (products.find((p) => p.id === it.productId)?.images[0]?.url ?? null) : null,
  })),
})

export async function listOrders(f: OrderFilters): Promise<Order[]> {
  await latency()
  const q = f.search?.trim().toLowerCase()
  const from = f.range.from.getTime()
  const to = f.range.to.getTime()
  return clone(
    orders
      .filter((o) => {
        const t = new Date(o.orderedAt).getTime()
        return t >= from && t < to
      })
      .filter((o) => !f.channel || f.channel === 'ALL' || o.channel === f.channel)
      .filter((o) => !f.status || f.status === 'ALL' || o.status === f.status)
      .filter(
        (o) =>
          !q ||
          o.orderNo.toLowerCase().includes(q) ||
          o.customer?.name.toLowerCase().includes(q) ||
          o.customer?.phone?.includes(q) ||
          o.items.some((it) => it.productName.toLowerCase().includes(q)),
      )
      .map(withImages),
  )
}

export async function getOrder(id: number): Promise<Order> {
  await latency(150)
  const o = orders.find((x) => x.id === id)
  if (!o) throw new Error('ไม่พบออเดอร์')
  return clone(withImages(o))
}

// ------------------------------------------------------------------ customers
export async function listCustomers(search?: string): Promise<CustomerSummary[]> {
  await latency()
  const q = search?.trim().toLowerCase()
  return customers
    .filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone?.includes(q) ||
        c.socialHandle?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q),
    )
    .map((c) => {
      const own = orders.filter((o) => o.customer?.id === c.id && o.status !== 'CANCELLED')
      return {
        ...c,
        orderCount: own.length,
        totalSpent: own.reduce((s, o) => s + o.total, 0),
        lastOrderedAt: own[0]?.orderedAt ?? null,
      }
    })
    .sort((a, b) => b.totalSpent - a.totalSpent)
}

export async function getCustomerOrders(customerId: number): Promise<Order[]> {
  await latency(150)
  return clone(orders.filter((o) => o.customer?.id === customerId))
}

// ------------------------------------------------------------------ reports
export async function getReport(preset: RangePreset) {
  await latency(300)
  const range = rangeFromPreset(preset)
  const g = granularityFor(preset)
  const current = revenueOrders(orders, range)
  const prev = revenueOrders(orders, previousRange(range))
  const summary = summarize(current)
  const prevSummary = summarize(prev)
  return {
    range,
    granularity: g,
    summary,
    deltas: {
      revenue: delta(summary.revenue, prevSummary.revenue),
      orderCount: delta(summary.orderCount, prevSummary.orderCount),
      avgOrder: delta(summary.avgOrder, prevSummary.avgOrder),
      grossProfit: delta(summary.grossProfit, prevSummary.grossProfit),
    },
    series: timeSeries(current, range, g),
    byType: byType(current, (t) => PRODUCT_TYPE_LABEL[t]),
    byChannel: byChannel(current, (c) => CHANNEL_LABEL[c]),
    byBrand: byBrand(current),
    topProducts: topProducts(current, 10),
  }
}
export type Report = Awaited<ReturnType<typeof getReport>>

// ------------------------------------------------------------------ dashboard
export async function getDashboard(preset: RangePreset) {
  const report = await getReport(preset)
  const live = liveProducts()
  const stockValue = live.reduce((s, p) => s + p.quantity * (p.costPrice ?? 0), 0)
  const retailValue = live.reduce((s, p) => s + p.quantity * p.price, 0)
  const forSale = live.filter((p) => p.status === 'ACTIVE' && p.quantity > 0).length
  const lowStock = live
    .filter((p) => p.type !== 'BAG' && p.status === 'ACTIVE' && p.quantity <= LOW_STOCK_THRESHOLD)
    .sort((a, b) => a.quantity - b.quantity)
  const expiring = live
    .filter((p) => p.cosmetic?.expiresAt && daysUntil(p.cosmetic.expiresAt) <= EXPIRY_WARNING_DAYS)
    .sort((a, b) => a.cosmetic!.expiresAt!.localeCompare(b.cosmetic!.expiresAt!))
  return {
    ...report,
    stock: { stockValue, retailValue, forSale, total: live.length },
    lowStock: clone(lowStock),
    expiring: clone(expiring),
    recentOrders: clone(orders.slice(0, 6).map(withImages)),
  }
}
export type Dashboard = Awaited<ReturnType<typeof getDashboard>>
