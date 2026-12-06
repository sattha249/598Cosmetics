import { Router } from 'express'
import { z } from 'zod'
import type { CustomerSummary, Order } from '../contract.js'
import { prisma } from '../db.js'
import type { Prisma } from '../generated/prisma/client.js'
import { notFound } from '../lib/errors.js'
import { orderInclude, toCustomer, toOrder } from '../lib/mappers.js'
import { idParam, searchParam } from '../lib/validate.js'

export function customersRouter() {
  const router = Router()

  /** Customers with their totals (every order except CANCELLED), biggest spenders first */
  router.get('/', async (req, res) => {
    const { search } = z.object({ search: searchParam }).parse(req.query)
    const where: Prisma.CustomerWhereInput = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search } },
            { socialHandle: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}
    const customers = await prisma.customer.findMany({ where })
    const stats = await prisma.order.groupBy({
      by: ['customerId'],
      where: { customerId: { in: customers.map((c) => c.id) }, status: { not: 'CANCELLED' } },
      _count: { _all: true },
      _sum: { total: true },
      _max: { orderedAt: true },
    })
    const byId = new Map(stats.map((s) => [s.customerId, s]))

    const out: CustomerSummary[] = customers.map((c) => {
      const s = byId.get(c.id)
      return {
        ...toCustomer(c),
        orderCount: s?._count._all ?? 0,
        totalSpent: s?._sum.total?.toNumber() ?? 0,
        lastOrderedAt: s?._max.orderedAt?.toISOString() ?? null,
      }
    })
    out.sort(
      (a, b) =>
        b.totalSpent - a.totalSpent || (b.lastOrderedAt ?? '').localeCompare(a.lastOrderedAt ?? '') || a.id - b.id,
    )
    res.json(out)
  })

  /** Every order of one customer, any status, newest first */
  router.get('/:id/orders', async (req, res) => {
    const id = idParam(req)
    const customer = await prisma.customer.findUnique({ where: { id }, select: { id: true } })
    if (!customer) throw notFound('ไม่พบลูกค้า')
    const rows = await prisma.order.findMany({
      where: { customerId: id },
      include: orderInclude,
      orderBy: [{ orderedAt: 'desc' }, { id: 'desc' }],
    })
    res.json(rows.map(toOrder) satisfies Order[])
  })

  return router
}
