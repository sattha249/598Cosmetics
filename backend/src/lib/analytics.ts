/**
 * Report math (design doc §8). Pure functions over sales already loaded from
 * the database, so they are easy to test.
 * - Revenue = SUM(orders.total), shipping included.
 * - Breakdowns (type, channel, brand, product) = SUM(line_total), no shipping.
 * - Gross profit = SUM(line_total − quantity × unit_cost) where the cost is known.
 */
import type {
  Granularity,
  ProductType,
  SalesChannel,
  SeriesPoint,
  Share,
  Summary,
  TopProduct,
} from '../contract.js'
import { bucketKey, bucketStarts, type Range } from './time.js'

export interface SaleLine {
  productId: number | null
  productName: string
  productType: ProductType
  brandName: string | null
  quantity: number
  lineTotal: number
  unitCost: number | null
}

export interface Sale {
  orderedAt: Date
  channel: SalesChannel
  total: number
  items: SaleLine[]
}

/** Round money to satang, so float noise never reaches the client */
export const round2 = (n: number) => Math.round(n * 100) / 100

export function summarize(sales: Sale[]): Summary {
  let revenue = 0
  let itemsSold = 0
  let grossProfit = 0
  let lineRevenue = 0
  let costedRevenue = 0
  for (const s of sales) {
    revenue += s.total
    for (const it of s.items) {
      itemsSold += it.quantity
      lineRevenue += it.lineTotal
      if (it.unitCost != null) {
        costedRevenue += it.lineTotal
        grossProfit += it.lineTotal - it.quantity * it.unitCost
      }
    }
  }
  return {
    revenue: round2(revenue),
    orderCount: sales.length,
    avgOrder: sales.length ? round2(revenue / sales.length) : 0,
    itemsSold,
    grossProfit: round2(grossProfit),
    costCoverage: lineRevenue ? costedRevenue / lineRevenue : 0,
  }
}

const emptyByType = (): Record<ProductType, number> => ({ BAG: 0, COSMETIC: 0, OTHER: 0 })

/** One point per day or month in the range, including empty ones */
export function timeSeries(sales: Sale[], range: Range, g: Granularity): SeriesPoint[] {
  const buckets = new Map<string, SeriesPoint>()
  for (const start of bucketStarts(range, g)) {
    const key = bucketKey(start, g)
    buckets.set(key, { key, iso: start.toISOString(), revenue: 0, orders: 0, byType: emptyByType() })
  }
  for (const s of sales) {
    const b = buckets.get(bucketKey(s.orderedAt, g))
    if (!b) continue
    b.revenue += s.total
    b.orders += 1
    for (const it of s.items) b.byType[it.productType] += it.lineTotal
  }
  return [...buckets.values()].map((b) => ({
    ...b,
    revenue: round2(b.revenue),
    byType: { BAG: round2(b.byType.BAG), COSMETIC: round2(b.byType.COSMETIC), OTHER: round2(b.byType.OTHER) },
  }))
}

function toShares<K extends string>(map: Map<K, number>, label: (k: K) => string): Share<K>[] {
  const total = [...map.values()].reduce((s, v) => s + v, 0)
  return [...map.entries()]
    .map(([key, value]) => ({ key, label: label(key), value: round2(value), share: total ? value / total : 0 }))
    .sort((a, b) => b.value - a.value)
}

/** Always all three types, even at 0 */
export function byType(sales: Sale[], label: (t: ProductType) => string): Share<ProductType>[] {
  const m = new Map<ProductType, number>([
    ['BAG', 0],
    ['COSMETIC', 0],
    ['OTHER', 0],
  ])
  for (const s of sales) for (const it of s.items) m.set(it.productType, m.get(it.productType)! + it.lineTotal)
  return toShares(m, label)
}

export function byChannel(sales: Sale[], label: (c: SalesChannel) => string): Share<SalesChannel>[] {
  const m = new Map<SalesChannel, number>()
  for (const s of sales) {
    const lines = s.items.reduce((sum, it) => sum + it.lineTotal, 0)
    m.set(s.channel, (m.get(s.channel) ?? 0) + lines)
  }
  return toShares(m, label)
}

export const NO_BRAND = 'ไม่ระบุแบรนด์'

/** The top `top - 1` brands, then everything else folded into one "แบรนด์อื่น (n)" row */
export function byBrand(sales: Sale[], top = 8): Share[] {
  const m = new Map<string, number>()
  for (const s of sales)
    for (const it of s.items) {
      const k = it.brandName ?? NO_BRAND
      m.set(k, (m.get(k) ?? 0) + it.lineTotal)
    }
  const all = toShares(m, (k) => k)
  if (all.length <= top) return all
  const head = all.slice(0, top - 1)
  const rest = all.slice(top - 1)
  return [
    ...head,
    {
      key: '__other',
      label: `แบรนด์อื่น (${rest.length})`,
      value: round2(rest.reduce((s, x) => s + x.value, 0)),
      share: rest.reduce((s, x) => s + x.share, 0),
    },
  ]
}

/** Lines are grouped by product; lines with no product left are grouped by their name */
export function topProducts(sales: Sale[], limit = 10): TopProduct[] {
  const m = new Map<string, TopProduct>()
  for (const s of sales)
    for (const it of s.items) {
      const key = it.productId != null ? `p${it.productId}` : `n${it.productName}`
      const cur = m.get(key) ?? {
        key,
        productId: it.productId,
        name: it.productName,
        brandName: it.brandName,
        type: it.productType,
        quantity: 0,
        revenue: 0,
      }
      cur.quantity += it.quantity
      cur.revenue += it.lineTotal
      m.set(key, cur)
    }
  return [...m.values()]
    .map((p) => ({ ...p, revenue: round2(p.revenue) }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit)
}

/** Relative change; null when there is nothing to compare against */
export const delta = (current: number, previous: number) => (previous ? (current - previous) / previous : null)
