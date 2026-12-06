import { Router } from 'express'
import type { Brand } from '../contract.js'
import { prisma } from '../db.js'
import { toBrand } from '../lib/mappers.js'

export function brandsRouter() {
  const router = Router()
  router.get('/', async (_req, res) => {
    const rows = await prisma.brand.findMany()
    // sort here rather than in SQL so the order does not depend on the database collation
    res.json(rows.map(toBrand).sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })) satisfies Brand[])
  })
  return router
}
