/**
 * Report math, following section 8 of the design doc.
 * Runs on the client against mock data today; the backend will own it later
 * and return the same shapes.
 */
import { REVENUE_STATUSES } from './constants'
import { bangkokYm, bangkokYmd } from './format'
import type { Order, ProductType, SalesChannel } from './types'

export type RangePreset = '7d' | '30d' | '90d' | '12m' | 'ytd'
export type Granularity = 'day' | 'month'

export interface DateRange {
  from: Date // inclusive
  to: Date // exclusive
}

export const RANGE_LABEL: Record<RangePreset, string> = {
  '7d': '7 วัน',
  '30d': '30 วัน',
  '90d': '90 วัน',
  '12m': '12 เดือน',
  ytd: 'ปีนี้',
}

export function rangeFromPreset(preset: RangePreset, now = new Date()): DateRange {
  const to = new Date(now)
  to.setHours(24, 0, 0, 0)
  const from = new Date(to)
  switch (preset) {
    case '7d':
      from.setDate(from.getDate() - 7)
      break
    case '30d':
      from.setDate(from.getDate() - 30)
      break
    case '90d':
      from.setDate(from.getDate() - 90)
      break
    case '12m':
      // current month + the 11 before it = 12 monthly buckets
      from.setDate(1)
      from.setMonth(from.getMonth() - 11)
      from.setHours(0, 0, 0, 0)
      break
    case 'ytd':
      from.setMonth(0, 1)
      break
  }
  return { from, to }
}

export function previousRange({ from, to }: DateRange): DateRange {
  const span = to.getTime() - from.getTime()
  return { from: new Date(from.getTime() - span), to: new Date(from) }
}

export const granularityFor = (preset: RangePreset): Granularity =>
  preset === '12m' || preset === 'ytd' ? 'month' : 'day'

const inRange = (iso: string, r: DateRange) => {
  const t = new Date(iso).getTime()
  return t >= r.from.getTime() && t < r.to.getTime()
}

export const revenueOrders = (orders: Order[], r: DateRange) =>
  orders.filter((o) => REVENUE_STATUSES.includes(o.status) && inRange(o.orderedAt, r))

export interface Summary {
  revenue: number
  orderCount: number
  avgOrder: number
  itemsSold: number
  grossProfit: number
  /** share of line revenue that has a known unit cost (0–1) */
  costCoverage: number
}

export function summarize(orders: Order[]): Summary {
  let revenue = 0
  let itemsSold = 0
  let grossProfit = 0
  let lineRevenue = 0
  let costedRevenue = 0
  for (const o of orders) {
    revenue += o.total
    for (const it of o.items) {
      itemsSold += it.quantity
      lineRevenue += it.lineTotal
      if (it.unitCost != null) {
        costedRevenue += it.lineTotal
        grossProfit += it.lineTotal - it.quantity * it.unitCost
      }
    }
  }
  return {
    revenue,
    orderCount: orders.length,
    avgOrder: orders.length ? revenue / orders.length : 0,
    itemsSold,
    grossProfit,
    costCoverage: lineRevenue ? costedRevenue / lineRevenue : 0,
  }
}

export interface SeriesPoint {
  key: string // YYYY-MM-DD or YYYY-MM
  iso: string // representative date for formatting
  revenue: number
  orders: number
  byType: Record<ProductType, number>
}

const emptyByType = (): Record<ProductType, number> => ({ BAG: 0, COSMETIC: 0, OTHER: 0 })

export function timeSeries(orders: Order[], r: DateRange, g: Granularity): SeriesPoint[] {
  const buckets = new Map<string, SeriesPoint>()
  const cursor = new Date(r.from)
  while (cursor < r.to) {
    const key = g === 'day' ? bangkokYmd(cursor) : bangkokYm(cursor)
    if (!buckets.has(key)) {
      buckets.set(key, { key, iso: cursor.toISOString(), revenue: 0, orders: 0, byType: emptyByType() })
    }
    if (g === 'day') cursor.setDate(cursor.getDate() + 1)
    else cursor.setMonth(cursor.getMonth() + 1, 1)
  }
  for (const o of orders) {
    const d = new Date(o.orderedAt)
    const key = g === 'day' ? bangkokYmd(d) : bangkokYm(d)
    const b = buckets.get(key)
    if (!b) continue
    b.revenue += o.total
    b.orders += 1
    for (const it of o.items) b.byType[it.productType] += it.lineTotal
  }
  return [...buckets.values()]
}

export interface Share<K extends string = string> {
  key: K
  label: string
  value: number
  share: number
}

function toShares<K extends string>(map: Map<K, number>, label: (k: K) => string): Share<K>[] {
  const total = [...map.values()].reduce((s, v) => s + v, 0)
  return [...map.entries()]
    .map(([key, value]) => ({ key, label: label(key), value, share: total ? value / total : 0 }))
    .sort((a, b) => b.value - a.value)
}

export function byType(orders: Order[], label: (t: ProductType) => string): Share<ProductType>[] {
  const m = new Map<ProductType, number>([
    ['BAG', 0],
    ['COSMETIC', 0],
    ['OTHER', 0],
  ])
  for (const o of orders) for (const it of o.items) m.set(it.productType, m.get(it.productType)! + it.lineTotal)
  return toShares(m, label)
}

export function byChannel(orders: Order[], label: (c: SalesChannel) => string): Share<SalesChannel>[] {
  const m = new Map<SalesChannel, number>()
  for (const o of orders) {
    const lines = o.items.reduce((s, it) => s + it.lineTotal, 0)
    m.set(o.channel, (m.get(o.channel) ?? 0) + lines)
  }
  return toShares(m, label)
}

export function byBrand(orders: Order[], top = 8): Share[] {
  const m = new Map<string, number>()
  for (const o of orders)
    for (const it of o.items) {
      const k = it.brandName ?? 'ไม่ระบุแบรนด์'
      m.set(k, (m.get(k) ?? 0) + it.lineTotal)
    }
  const all = toShares(m, (k) => k)
  if (all.length <= top) return all
  const head = all.slice(0, top - 1)
  const rest = all.slice(top - 1)
  const value = rest.reduce((s, x) => s + x.value, 0)
  return [...head, { key: '__other', label: `แบรนด์อื่น (${rest.length})`, value, share: rest.reduce((s, x) => s + x.share, 0) }]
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

export function topProducts(orders: Order[], limit = 10): TopProduct[] {
  const m = new Map<string, TopProduct>()
  for (const o of orders)
    for (const it of o.items) {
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
  return [...m.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit)
}

export const delta = (current: number, previous: number) => (previous ? (current - previous) / previous : null)
