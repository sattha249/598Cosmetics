import { beforeAll, describe, expect, it } from 'vitest'
import type { CustomerSummary, Dashboard, Order, OrderList, Product, Report } from '../src/contract.js'
import { prisma } from '../src/db.js'
import { bangkokDateFromToday, bangkokYmd } from '../src/lib/time.js'
import { bagInput, cosmeticInput, createOrder, daysAgo, hoursAgo, PNG_1PX, setupApi } from './helpers.js'

let api: Awaited<ReturnType<typeof setupApi>>
let lipstick: Product
let ann: number
let bee: number

/*
 * Fixture (all within the last 30 days unless noted):
 *   o1  ann  COMPLETED  INSTAGRAM  lipstick ×2 @1650 (cost 990) + 60 shipping        = 3360
 *   o2  ann  CANCELLED  LINE       bag @50000                                         (not revenue)
 *   o3  bee  PENDING    LINE       lipstick ×1                                        (not revenue)
 *   o4  —    SHIPPED    WALK_IN    old bag snapshot (no product) @120000, no cost      = 120000
 *   o5  bee  COMPLETED  SHOPEE     45 days ago, scarf @2000 (cost 1200)              (previous period)
 */
beforeAll(async () => {
  api = await setupApi()
  const img = (await api.upload('/api/uploads/images').attach('file', PNG_1PX, 'a.png')).body
  lipstick = (await api.post('/api/products', cosmeticInput({ images: [img] }))).body
  ann = (await prisma.customer.create({ data: { name: 'แอน ศรีสุข', phone: '081-111-1111', socialHandle: '@ann' } })).id
  bee = (await prisma.customer.create({ data: { name: 'บี ทองดี', phone: '089-222-2222', email: 'bee@example.com' } })).id

  const lip = { productId: lipstick.id, productName: lipstick.name, productType: 'COSMETIC' as const, unitPrice: 1650, unitCost: 990 }
  await createOrder({ orderedAt: hoursAgo(30), customerId: ann, shippingFee: 60, items: [{ ...lip, quantity: 2 }] })
  await createOrder({
    orderedAt: hoursAgo(20),
    customerId: ann,
    status: 'CANCELLED',
    channel: 'LINE',
    items: [{ productName: 'Lady Dior', productType: 'BAG', unitPrice: 50000 }],
  })
  await createOrder({ orderedAt: hoursAgo(10), customerId: bee, status: 'PENDING', channel: 'LINE', items: [lip] })
  await createOrder({
    orderedAt: hoursAgo(5),
    status: 'SHIPPED',
    channel: 'WALK_IN',
    items: [{ productName: 'Hermès Lindy 26', productType: 'BAG', brandName: 'Hermès', unitPrice: 120000 }],
  })
  await createOrder({
    orderedAt: daysAgo(45),
    customerId: bee,
    channel: 'SHOPEE',
    items: [{ productName: 'Scarf', productType: 'OTHER', brandName: null, unitPrice: 2000, unitCost: 1200 }],
  })
})

describe('GET /api/orders', () => {
  const list = async (qs: string) => (await api.get(`/api/orders${qs}`)).body as OrderList

  it('returns the page, the total and a revenue summary over the whole filter', async () => {
    const res = await list('?range=30d')
    expect(res.total).toBe(4)
    expect(res.items.map((o) => o.orderNo)).toEqual(['SO-TEST-0004', 'SO-TEST-0003', 'SO-TEST-0002', 'SO-TEST-0001'])
    // revenue statuses only: 3360 + 120000; items 2 + 1
    expect(res.summary).toEqual({ revenue: 123360, itemsSold: 3 })
    expect(res.range).toEqual({ from: expect.any(String), to: expect.any(String) })
  })

  it('pages with limit and offset while the summary still covers every page', async () => {
    const res = await list('?range=30d&limit=1&offset=1')
    expect(res.items.map((o) => o.orderNo)).toEqual(['SO-TEST-0003'])
    expect(res.total).toBe(4)
    expect(res.summary.revenue).toBe(123360)
  })

  it('filters by range, channel and status', async () => {
    expect((await list('?range=90d')).total).toBe(5)
    expect((await list('?range=30d&channel=LINE')).items.map((o) => o.orderNo)).toEqual(['SO-TEST-0003', 'SO-TEST-0002'])
    expect((await list('?range=30d&status=CANCELLED')).summary).toEqual({ revenue: 0, itemsSold: 0 })
  })

  it('searches order number, customer name or phone, and product name', async () => {
    expect((await list('?range=30d&search=test-0004')).total).toBe(1)
    expect((await list('?range=30d&search=แอน')).total).toBe(2)
    expect((await list('?range=30d&search=089-222')).total).toBe(1)
    expect((await list('?range=30d&search=lindy')).items[0]!.orderNo).toBe('SO-TEST-0004')
  })

  it('rejects an unknown range', async () => {
    expect((await api.get('/api/orders?range=2y')).status).toBe(400)
  })
})

describe('GET /api/orders/:id', () => {
  it('returns the order with its lines, the customer and the product image', async () => {
    const { items } = await (async () => (await api.get('/api/orders?range=30d&search=test-0001')).body as OrderList)()
    const res = await api.get(`/api/orders/${items[0]!.id}`)
    expect(res.status).toBe(200)
    const o = res.body as Order
    expect(o).toMatchObject({
      orderNo: 'SO-TEST-0001',
      customer: { id: ann, name: 'แอน ศรีสุข', phone: '081-111-1111' },
      channel: 'INSTAGRAM',
      status: 'COMPLETED',
      subtotal: 3300,
      shippingFee: 60,
      total: 3360,
      paidAt: null,
      paymentMethod: null,
      source: 'IMPORT',
    })
    expect(o.items).toEqual([
      {
        id: expect.any(Number),
        productId: lipstick.id,
        sku: null,
        productName: lipstick.name,
        productType: 'COSMETIC',
        brandName: 'Dior',
        quantity: 2,
        unitPrice: 1650,
        unitCost: 990,
        lineTotal: 3300,
        imageUrl: lipstick.images[0]!.url,
      },
    ])
  })

  it('is 404 when missing', async () => {
    expect((await api.get('/api/orders/99999')).body.error.message).toBe('ไม่พบออเดอร์')
  })
})

describe('customers', () => {
  it('GET /api/customers totals every order except cancelled, biggest spender first', async () => {
    const res = await api.get('/api/customers')
    const rows = res.body as CustomerSummary[]
    expect(rows.map((c) => [c.name, c.orderCount, c.totalSpent])).toEqual([
      ['บี ทองดี', 2, 3650], // pending 1650 + completed 2000
      ['แอน ศรีสุข', 1, 3360], // the cancelled 50000 does not count
    ])
    expect(rows.find((c) => c.id === ann)).toEqual({
      id: ann,
      name: 'แอน ศรีสุข',
      phone: '081-111-1111',
      email: null,
      socialHandle: '@ann',
      address: null,
      note: null,
      createdAt: expect.any(String),
      orderCount: 1,
      totalSpent: 3360,
      lastOrderedAt: expect.any(String),
    })
  })

  it('searches name, phone, handle and email', async () => {
    for (const q of ['บี', '089', 'BEE@', '@ann']) {
      expect(((await api.get(`/api/customers?search=${encodeURIComponent(q)}`)).body as CustomerSummary[]).length).toBe(1)
    }
  })

  it('GET /api/customers/:id/orders lists every order of the customer, newest first', async () => {
    const orders = (await api.get(`/api/customers/${ann}/orders`)).body as Order[]
    expect(orders.map((o) => [o.orderNo, o.status])).toEqual([
      ['SO-TEST-0002', 'CANCELLED'],
      ['SO-TEST-0001', 'COMPLETED'],
    ])
    expect((await api.get('/api/customers/9999/orders')).status).toBe(404)
  })
})

describe('GET /api/reports', () => {
  it('counts revenue orders only, with breakdowns by line totals', async () => {
    const r = (await api.get('/api/reports?range=30d')).body as Report
    expect(r.granularity).toBe('day')
    expect(r.series).toHaveLength(30)
    expect(r.summary).toEqual({
      revenue: 123360,
      orderCount: 2,
      avgOrder: 61680,
      itemsSold: 3,
      grossProfit: 3300 - 2 * 990,
      costCoverage: 3300 / 123300,
    })
    // previous 30 days had one 2000 order
    expect(r.deltas.revenue).toBeCloseTo((123360 - 2000) / 2000)
    expect(r.deltas.orderCount).toBe(1)
    expect(r.byType.map((s) => [s.key, s.label, s.value])).toEqual([
      ['BAG', 'กระเป๋า', 120000],
      ['COSMETIC', 'เครื่องสำอาง', 3300],
      ['OTHER', 'อื่น ๆ', 0],
    ])
    expect(r.byChannel.map((s) => [s.key, s.label, s.value])).toEqual([
      ['WALK_IN', 'หน้าร้าน', 120000],
      ['INSTAGRAM', 'Instagram', 3300],
    ])
    expect(r.byBrand.map((s) => [s.label, s.value])).toEqual([
      ['Hermès', 120000],
      ['Dior', 3300],
    ])
    expect(r.topProducts.map((t) => [t.key, t.quantity, t.revenue])).toEqual([
      ['nHermès Lindy 26', 1, 120000],
      [`p${lipstick.id}`, 2, 3300],
    ])
    const total = r.series.reduce((s, p) => s + p.revenue, 0)
    expect(total).toBe(123360)
  })

  it('buckets by Bangkok day', async () => {
    const r = (await api.get('/api/reports?range=7d')).body as Report
    expect(r.series.at(-1)!.key).toBe(bangkokYmd(new Date()))
    const day = (d: Date) => r.series.find((p) => p.key === bangkokYmd(d))!
    expect(day(hoursAgo(5)).byType.BAG).toBe(120000)
  })

  it('12m is monthly, 12 buckets', async () => {
    const r = (await api.get('/api/reports?range=12m')).body as Report
    expect(r.granularity).toBe('month')
    expect(r.series).toHaveLength(12)
    expect(r.summary.orderCount).toBe(3)
  })

  it('a quiet previous period gives null deltas, not Infinity', async () => {
    const r = (await api.get('/api/reports?range=ytd')).body as Report
    for (const v of Object.values(r.deltas)) expect(v === null || Number.isFinite(v)).toBe(true)
  })
})

describe('GET /api/dashboard', () => {
  it('adds stock value, low stock, expiring cosmetics and recent orders', async () => {
    const soon = bangkokDateFromToday(20).toISOString().slice(0, 10)
    const expiring = (
      await api.post(
        '/api/products',
        cosmeticInput({
          sku: 'COS-00002',
          quantity: 2,
          costPrice: 500,
          price: 900,
          cosmetic: { ...cosmeticInput().cosmetic!, manufacturedAt: '2025-01-01', expiresAt: soon },
        }),
      )
    ).body as Product
    await api.post('/api/products', bagInput({ quantity: 1 })) // bags are never "low stock"

    const d = (await api.get('/api/dashboard?range=30d')).body as Dashboard
    expect(d.summary.revenue).toBe(123360)
    expect(d.stock).toEqual({
      stockValue: 12 * 990 + 2 * 500 + 231000,
      retailValue: 12 * 1650 + 2 * 900 + 289000,
      forSale: 3,
      total: 3,
    })
    expect(d.lowStock.map((p) => p.sku)).toEqual(['COS-00002'])
    expect(d.expiring.map((p) => [p.id, p.cosmetic?.expiresAt])).toEqual([[expiring.id, soon]])
    expect(d.recentOrders.map((o) => o.orderNo)).toEqual([
      'SO-TEST-0004',
      'SO-TEST-0003',
      'SO-TEST-0002',
      'SO-TEST-0001',
      'SO-TEST-0005',
    ])
  })
})
