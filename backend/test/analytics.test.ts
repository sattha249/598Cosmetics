import { describe, expect, it } from 'vitest'
import { byBrand, byType, summarize, timeSeries, topProducts, type Sale } from '../src/lib/analytics.js'
import { rangeFromPreset } from '../src/lib/time.js'

const NOW = new Date('2026-12-06T05:00:00.000Z') // 12:00 Bangkok

const sale = (over: Partial<Sale> & Pick<Sale, 'items'>): Sale => ({
  orderedAt: NOW,
  channel: 'INSTAGRAM',
  total: over.items.reduce((s, it) => s + it.lineTotal, 0),
  ...over,
})
const line = (lineTotal: number, extra: Partial<Sale['items'][number]> = {}): Sale['items'][number] => ({
  productId: null,
  productName: 'x',
  productType: 'COSMETIC',
  brandName: 'Dior',
  quantity: 1,
  lineTotal,
  unitCost: null,
  ...extra,
})

describe('summarize', () => {
  it('revenue includes shipping; profit and coverage only use lines with a known cost', () => {
    const s = summarize([
      sale({ total: 1060, items: [line(1000, { unitCost: 600 })] }), // 60 shipping
      sale({ items: [line(500), line(0.1, { unitCost: 0.05 }), line(0.2, { unitCost: 0.1 })] }),
    ])
    expect(s.revenue).toBe(1560.3)
    expect(s.orderCount).toBe(2)
    expect(s.avgOrder).toBe(780.15)
    expect(s.itemsSold).toBe(4)
    expect(s.grossProfit).toBe(400.15) // rounded to satang, no float noise
    expect(s.costCoverage).toBeCloseTo(1000.3 / 1500.3)
  })

  it('is all zeros with no sales', () => {
    expect(summarize([])).toEqual({ revenue: 0, orderCount: 0, avgOrder: 0, itemsSold: 0, grossProfit: 0, costCoverage: 0 })
  })
})

describe('breakdowns', () => {
  it('byType always lists all three types', () => {
    expect(byType([sale({ items: [line(100)] })], (t) => t).map((s) => [s.key, s.value])).toEqual([
      ['COSMETIC', 100],
      ['BAG', 0],
      ['OTHER', 0],
    ])
  })

  it('byBrand keeps the top 7 and folds the rest into one row', () => {
    const items = Array.from({ length: 10 }, (_, i) => line(1000 - i * 10, { brandName: `B${i}` }))
    const rows = byBrand([sale({ items })])
    expect(rows).toHaveLength(8)
    expect(rows[7]).toMatchObject({ key: '__other', label: 'แบรนด์อื่น (3)', value: 930 + 920 + 910 })
  })

  it('topProducts groups by product id, or by name when the product is gone', () => {
    const top = topProducts([
      sale({ items: [line(100, { productId: 7, quantity: 2 }), line(300, { productName: 'Old bag' })] }),
      sale({ items: [line(150, { productId: 7 })] }),
    ])
    expect(top.map((t) => [t.key, t.quantity, t.revenue])).toEqual([
      ['nOld bag', 1, 300],
      ['p7', 3, 250],
    ])
  })

  it('timeSeries has a point for every day, empty days included', () => {
    const range = rangeFromPreset('7d', NOW)
    const pts = timeSeries([sale({ items: [line(100, { productType: 'BAG' })] })], range, 'day')
    expect(pts).toHaveLength(7)
    expect(pts.at(-1)).toMatchObject({ key: '2026-12-06', revenue: 100, orders: 1, byType: { BAG: 100, COSMETIC: 0, OTHER: 0 } })
    expect(pts[0]).toMatchObject({ revenue: 0, orders: 0 })
  })
})
