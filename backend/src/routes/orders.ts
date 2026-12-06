import { Router } from 'express'
import { z } from 'zod'
import type { Order, OrderList } from '../contract.js'
import { prisma } from '../db.js'
import type { Prisma } from '../generated/prisma/client.js'
import { notFound } from '../lib/errors.js'
import { orderInclude, toOrder } from '../lib/mappers.js'
import { REVENUE_STATUSES } from '../lib/rules.js'
import { rangeDto, rangeFromPreset } from '../lib/time.js'
import { idParam, rangePreset, searchParam } from '../lib/validate.js'

export const CHANNELS = ['INSTAGRAM', 'FACEBOOK', 'LINE', 'TIKTOK', 'SHOPEE', 'LAZADA', 'WALK_IN', 'OTHER'] as const
export const ORDER_STATUSES = ['PENDING', 'PAID', 'SHIPPED', 'COMPLETED', 'CANCELLED'] as const

const listQuery = z.object({
  range: rangePreset.default('30d'),
  search: searchParam,
  channel: z.enum([...CHANNELS, 'ALL']).default('ALL'),
  status: z.enum([...ORDER_STATUSES, 'ALL']).default('ALL'),
  limit: z.coerce.number().int().min(1).max(200).default(40),
  offset: z.coerce.number().int().min(0).default(0),
})

const newestFirst = [{ orderedAt: 'desc' }, { id: 'desc' }] satisfies Prisma.OrderOrderByWithRelationInput[]

export function ordersRouter() {
  const router = Router()

  router.get('/', async (req, res) => {
    const q = listQuery.parse(req.query)
    const range = rangeFromPreset(q.range)
    const where: Prisma.OrderWhereInput = {
      orderedAt: { gte: range.from, lt: range.to },
      ...(q.channel !== 'ALL' && { channel: q.channel }),
      ...(q.status !== 'ALL' && { status: q.status }),
      ...(q.search && {
        OR: [
          { orderNo: { contains: q.search, mode: 'insensitive' } },
          { customer: { name: { contains: q.search, mode: 'insensitive' } } },
          { customer: { phone: { contains: q.search } } },
          { items: { some: { productName: { contains: q.search, mode: 'insensitive' } } } },
        ],
      }),
    }
    const revenueWhere: Prisma.OrderWhereInput = { AND: [where, { status: { in: REVENUE_STATUSES } }] }

    const [rows, total, revenue, items] = await Promise.all([
      prisma.order.findMany({ where, include: orderInclude, orderBy: newestFirst, take: q.limit, skip: q.offset }),
      prisma.order.count({ where }),
      prisma.order.aggregate({ where: revenueWhere, _sum: { total: true } }),
      prisma.orderItem.aggregate({ where: { order: revenueWhere }, _sum: { quantity: true } }),
    ])

    res.json({
      items: rows.map(toOrder),
      total,
      range: rangeDto(range),
      summary: {
        revenue: revenue._sum.total?.toNumber() ?? 0,
        itemsSold: items._sum.quantity ?? 0,
      },
    } satisfies OrderList)
  })

  router.get('/:id', async (req, res) => {
    const row = await prisma.order.findUnique({ where: { id: idParam(req) }, include: orderInclude })
    if (!row) throw notFound('ไม่พบออเดอร์')
    res.json(toOrder(row) satisfies Order)
  })

  return router
}
