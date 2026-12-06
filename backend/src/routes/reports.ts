import { Router } from 'express'
import { z } from 'zod'
import type { Dashboard, RangePreset, Report, StockSummary } from '../contract.js'
import { prisma } from '../db.js'
import {
  byBrand,
  byChannel,
  byType,
  delta,
  round2,
  summarize,
  timeSeries,
  topProducts,
  type Sale,
} from '../lib/analytics.js'
import { orderInclude, productInclude, toOrder, toProduct } from '../lib/mappers.js'
import {
  CHANNEL_LABEL,
  EXPIRY_WARNING_DAYS,
  LOW_STOCK_THRESHOLD,
  PRODUCT_TYPE_LABEL,
  REVENUE_STATUSES,
} from '../lib/rules.js'
import { bangkokDateFromToday, granularityFor, previousRange, rangeDto, rangeFromPreset, type Range } from '../lib/time.js'
import { rangePreset } from '../lib/validate.js'

const rangeQuery = z.object({ range: rangePreset.default('30d') })

/** Revenue orders (PAID, SHIPPED, COMPLETED) placed in the range */
async function loadSales(range: Range): Promise<Sale[]> {
  const rows = await prisma.order.findMany({
    where: { status: { in: REVENUE_STATUSES }, orderedAt: { gte: range.from, lt: range.to } },
    select: {
      orderedAt: true,
      channel: true,
      total: true,
      items: {
        select: {
          productId: true,
          productName: true,
          productType: true,
          brandName: true,
          quantity: true,
          lineTotal: true,
          unitCost: true,
        },
      },
    },
  })
  return rows.map((o) => ({
    orderedAt: o.orderedAt,
    channel: o.channel,
    total: o.total.toNumber(),
    items: o.items.map((it) => ({
      ...it,
      lineTotal: it.lineTotal.toNumber(),
      unitCost: it.unitCost?.toNumber() ?? null,
    })),
  }))
}

export async function buildReport(preset: RangePreset, now = new Date()): Promise<Report> {
  const range = rangeFromPreset(preset, now)
  const prevRange = previousRange(range)
  const g = granularityFor(preset)
  const all = await loadSales({ from: prevRange.from, to: range.to })
  const current = all.filter((s) => s.orderedAt >= range.from)
  const previous = all.filter((s) => s.orderedAt < range.from)
  const summary = summarize(current)
  const prev = summarize(previous)
  return {
    range: rangeDto(range),
    granularity: g,
    summary,
    deltas: {
      revenue: delta(summary.revenue, prev.revenue),
      orderCount: delta(summary.orderCount, prev.orderCount),
      avgOrder: delta(summary.avgOrder, prev.avgOrder),
      grossProfit: delta(summary.grossProfit, prev.grossProfit),
    },
    series: timeSeries(current, range, g),
    byType: byType(current, (t) => PRODUCT_TYPE_LABEL[t]),
    byChannel: byChannel(current, (c) => CHANNEL_LABEL[c]),
    byBrand: byBrand(current),
    topProducts: topProducts(current, 10),
  }
}

async function buildDashboard(preset: RangePreset): Promise<Dashboard> {
  const live = { deletedAt: null }
  const [report, stockRows, lowStock, expiring, recentOrders] = await Promise.all([
    buildReport(preset),
    prisma.product.findMany({ where: live, select: { price: true, costPrice: true, quantity: true, status: true } }),
    prisma.product.findMany({
      where: { ...live, type: { not: 'BAG' }, status: 'ACTIVE', quantity: { lte: LOW_STOCK_THRESHOLD } },
      include: productInclude,
      orderBy: [{ quantity: 'asc' }, { name: 'asc' }],
    }),
    prisma.product.findMany({
      where: {
        ...live,
        quantity: { gt: 0 },
        cosmetic: { expiresAt: { not: null, lte: bangkokDateFromToday(EXPIRY_WARNING_DAYS) } },
      },
      include: productInclude,
      orderBy: [{ cosmetic: { expiresAt: 'asc' } }, { id: 'asc' }],
    }),
    prisma.order.findMany({ include: orderInclude, orderBy: [{ orderedAt: 'desc' }, { id: 'desc' }], take: 6 }),
  ])

  let stockValue = 0
  let retailValue = 0
  let forSale = 0
  for (const p of stockRows) {
    stockValue += p.quantity * (p.costPrice?.toNumber() ?? 0)
    retailValue += p.quantity * p.price.toNumber()
    if (p.status === 'ACTIVE' && p.quantity > 0) forSale += 1
  }
  const stock: StockSummary = {
    stockValue: round2(stockValue),
    retailValue: round2(retailValue),
    forSale,
    total: stockRows.length,
  }

  return {
    ...report,
    stock,
    lowStock: lowStock.map(toProduct),
    expiring: expiring.map(toProduct),
    recentOrders: recentOrders.map(toOrder),
  }
}

export function reportsRouter() {
  const router = Router()
  router.get('/reports', async (req, res) => {
    const { range } = rangeQuery.parse(req.query)
    res.json(await buildReport(range))
  })
  router.get('/dashboard', async (req, res) => {
    const { range } = rangeQuery.parse(req.query)
    res.json(await buildDashboard(range))
  })
  return router
}
