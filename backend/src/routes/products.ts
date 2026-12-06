import { Router } from 'express'
import { z } from 'zod'
import type { Product, ProductCounts, SkuSuggestion } from '../contract.js'
import { prisma, type Tx } from '../db.js'
import type { Prisma } from '../generated/prisma/client.js'
import { round2 } from '../lib/analytics.js'
import { conflict, notFound } from '../lib/errors.js'
import { productInclude, toProduct } from '../lib/mappers.js'
import { MAX_PRODUCT_IMAGES, SKU_PREFIX } from '../lib/rules.js'
import { bangkokParts, parseDateOnly } from '../lib/time.js'
import { idParam, optionalText, searchParam } from '../lib/validate.js'
import type { Storage } from '../services/storage.js'

const PRODUCT_TYPES = ['BAG', 'COSMETIC', 'OTHER'] as const
const PRODUCT_STATUSES = ['ACTIVE', 'INACTIVE'] as const
const BAG_CONDITIONS = ['N', 'S', 'A', 'AB', 'B', 'C'] as const
const BAG_ITEMS = ['BOX', 'DUST_BAG', 'RECEIPT', 'AUTH_CARD', 'STRAP', 'LOCK_KEY', 'CERTIFICATE', 'OTHER'] as const

// ------------------------------------------------------------------ input validation (mirrors the product form)
/** numeric(12,2): up to 9,999,999,999.99 */
const money = z.number().finite().min(0, 'ติดลบไม่ได้').max(9_999_999_999.99, 'ตัวเลขใหญ่เกินไป').transform(round2)

const ymd = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'วันที่ต้องอยู่ในรูปแบบ YYYY-MM-DD')
  .refine((s) => new Date(`${s}T00:00:00Z`).toISOString().startsWith(s), 'วันที่ไม่ถูกต้อง')
  .nullish()
  .transform((v) => v ?? null)

const bagSchema = z.object({
  model: optionalText(120),
  conditionGrade: z.enum(BAG_CONDITIONS),
  conditionNote: optionalText(1000),
  serialNo: optionalText(80),
  color: optionalText(80),
  material: optionalText(80),
  size: optionalText(80),
  productionYear: z
    .number()
    .int()
    .min(1950, 'ปีไม่ถูกต้อง')
    .refine((y) => y <= bangkokParts(new Date()).y, 'ปีไม่ถูกต้อง')
    .nullish()
    .transform((v) => v ?? null),
  includedItems: z
    .array(z.enum(BAG_ITEMS))
    .default([])
    .transform((items) => [...new Set(items)]),
  authenticationNote: optionalText(500),
})

const cosmeticSchema = z.object({
  sizeLabel: optionalText(40),
  shade: optionalText(80),
  lotNo: optionalText(60),
  manufacturedAt: ymd,
  expiresAt: ymd,
  fdaNotificationNo: optionalText(40),
})

const imageSchema = z.object({
  url: z
    .string()
    .trim()
    .max(1000)
    .refine((u) => /^https:\/\/\S+$/.test(u) || /^\/uploads\/[\w.-]+$/.test(u), 'ที่อยู่รูปไม่ถูกต้อง'),
  publicId: z.string().trim().min(1).max(300),
})

const productInputSchema = z
  .object({
    sku: z.string().trim().min(1, 'กรุณากรอกรหัสสินค้า').max(40, 'ยาวได้ไม่เกิน 40 ตัวอักษร'),
    type: z.enum(PRODUCT_TYPES),
    name: z.string().trim().min(1, 'กรุณากรอกชื่อสินค้า').max(200, 'ยาวได้ไม่เกิน 200 ตัวอักษร'),
    brandName: optionalText(100),
    description: optionalText(4000),
    price: money.refine((v) => v > 0, 'ราคาต้องมากกว่า 0'),
    costPrice: money.nullish().transform((v) => v ?? null),
    quantity: z.number().int('ต้องเป็นจำนวนเต็ม').min(0, 'ติดลบไม่ได้').max(1_000_000),
    status: z.enum(PRODUCT_STATUSES),
    images: z.array(imageSchema).max(MAX_PRODUCT_IMAGES, `รูปได้สูงสุด ${MAX_PRODUCT_IMAGES} รูป`).default([]),
    bag: bagSchema.nullish(),
    cosmetic: cosmeticSchema.nullish(),
  })
  .superRefine((v, ctx) => {
    if (v.type === 'BAG') {
      if (!v.bag) ctx.addIssue({ code: 'custom', path: ['bag'], message: 'กรุณากรอกรายละเอียดกระเป๋า' })
      if (v.quantity > 1)
        ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'กระเป๋ามือสองนับเป็นชิ้นเดียว (0 หรือ 1)' })
    }
    if (v.type === 'COSMETIC') {
      if (!v.cosmetic) ctx.addIssue({ code: 'custom', path: ['cosmetic'], message: 'กรุณากรอกรายละเอียดเครื่องสำอาง' })
      const m = v.cosmetic?.manufacturedAt
      const e = v.cosmetic?.expiresAt
      if (m && e && e <= m)
        ctx.addIssue({ code: 'custom', path: ['cosmetic', 'expiresAt'], message: 'วันหมดอายุต้องหลังวันผลิต' })
    }
    const ids = v.images.map((i) => i.publicId)
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', path: ['images'], message: 'มีรูปซ้ำกัน' })
  })

/** Parsed body. Its input side is checked against the contract's ProductInput in test/contract.test-d.ts */
type ParsedInput = z.output<typeof productInputSchema>
export type ProductInputSchemaIn = z.input<typeof productInputSchema>

const listQuery = z.object({
  search: searchParam,
  type: z.enum([...PRODUCT_TYPES, 'ALL']).default('ALL'),
  status: z.enum([...PRODUCT_STATUSES, 'ALL', 'SOLD_OUT']).default('ALL'),
})

// ------------------------------------------------------------------ helpers
const LIVE = { deletedAt: null } satisfies Prisma.ProductWhereInput

/** Next free code for the type: highest BAG-00012 style number + 1 (deleted products count too) */
export async function nextSku(db: Tx, type: keyof typeof SKU_PREFIX): Promise<string> {
  const prefix = `${SKU_PREFIX[type]}-`
  const rows = await db.product.findMany({ where: { sku: { startsWith: prefix } }, select: { sku: true } })
  let max = 0
  for (const { sku } of rows) {
    const n = /^[A-Z]+-(\d+)$/.exec(sku)?.[1]
    if (n) max = Math.max(max, Number(n))
  }
  return `${prefix}${String(max + 1).padStart(5, '0')}`
}

async function assertSkuFree(tx: Tx, sku: string, exceptId?: number) {
  const other = await tx.product.findUnique({ where: { sku }, select: { id: true } })
  if (other && other.id !== exceptId) throw conflict(`รหัสสินค้า ${sku} มีอยู่แล้ว`)
}

/** Brand by name, ignoring case; created if new */
async function resolveBrandId(tx: Tx, name: string | null): Promise<number | null> {
  if (!name) return null
  const found = await tx.brand.findFirst({ where: { name: { equals: name, mode: 'insensitive' } }, select: { id: true } })
  if (found) return found.id
  const created = await tx.brand.create({ data: { name }, select: { id: true } })
  return created.id
}

function scalars(input: ParsedInput, brandId: number | null) {
  return {
    sku: input.sku,
    type: input.type,
    name: input.name,
    brandId,
    description: input.description,
    price: input.price,
    costPrice: input.costPrice,
    quantity: input.quantity,
    status: input.status,
  }
}

const bagData = (b: NonNullable<ParsedInput['bag']>) => ({ ...b })
const cosmeticData = (c: NonNullable<ParsedInput['cosmetic']>) => ({
  ...c,
  manufacturedAt: parseDateOnly(c.manufacturedAt),
  expiresAt: parseDateOnly(c.expiresAt),
})

// ------------------------------------------------------------------ routes
export function productsRouter(storage: Storage) {
  const router = Router()

  /** Removes stored files that no product image points at any more. Never fails the request. */
  async function removeUnusedFiles(publicIds: string[]) {
    for (const publicId of publicIds) {
      try {
        const stillUsed = await prisma.productImage.count({ where: { publicId } })
        if (!stillUsed) await storage.remove(publicId)
      } catch (err) {
        console.warn(`Could not remove image ${publicId}:`, err)
      }
    }
  }

  router.get('/', async (req, res) => {
    const q = listQuery.parse(req.query)
    const where: Prisma.ProductWhereInput = {
      ...LIVE,
      ...(q.type !== 'ALL' && { type: q.type }),
      ...(q.status === 'SOLD_OUT' ? { quantity: 0 } : q.status !== 'ALL' ? { status: q.status } : {}),
      ...(q.search && {
        OR: [
          { name: { contains: q.search, mode: 'insensitive' } },
          { sku: { contains: q.search, mode: 'insensitive' } },
          { brand: { name: { contains: q.search, mode: 'insensitive' } } },
        ],
      }),
    }
    const rows = await prisma.product.findMany({
      where,
      include: productInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    })
    res.json(rows.map(toProduct) satisfies Product[])
  })

  router.get('/counts', async (_req, res) => {
    const groups = await prisma.product.groupBy({ by: ['type'], where: LIVE, _count: { _all: true } })
    const counts: ProductCounts = { ALL: 0, BAG: 0, COSMETIC: 0, OTHER: 0 }
    for (const g of groups) {
      counts[g.type] = g._count._all
      counts.ALL += g._count._all
    }
    res.json(counts)
  })

  router.get('/suggest-sku', async (req, res) => {
    const { type } = z.object({ type: z.enum(PRODUCT_TYPES).default('BAG') }).parse(req.query)
    res.json({ sku: await nextSku(prisma, type) } satisfies SkuSuggestion)
  })

  router.get('/:id', async (req, res) => {
    const row = await prisma.product.findFirst({ where: { id: idParam(req), ...LIVE }, include: productInclude })
    if (!row) throw notFound('ไม่พบสินค้า')
    res.json(toProduct(row) satisfies Product)
  })

  router.post('/', async (req, res) => {
    const input = productInputSchema.parse(req.body)
    const row = await prisma.$transaction(async (tx) => {
      await assertSkuFree(tx, input.sku)
      const brandId = await resolveBrandId(tx, input.brandName)
      return tx.product.create({
        data: {
          ...scalars(input, brandId),
          bag: input.type === 'BAG' && input.bag ? { create: bagData(input.bag) } : undefined,
          cosmetic: input.type === 'COSMETIC' && input.cosmetic ? { create: cosmeticData(input.cosmetic) } : undefined,
          images: { create: input.images.map((img, i) => ({ url: img.url, publicId: img.publicId, sortOrder: i })) },
        },
        include: productInclude,
      })
    })
    res.status(201).json(toProduct(row) satisfies Product)
  })

  router.put('/:id', async (req, res) => {
    const id = idParam(req)
    const input = productInputSchema.parse(req.body)
    const { row, removed } = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findFirst({ where: { id, ...LIVE }, include: { images: true } })
      if (!existing) throw notFound('ไม่พบสินค้า')
      await assertSkuFree(tx, input.sku, id)
      const brandId = await resolveBrandId(tx, input.brandName)

      // details follow the type: switching type drops the old details
      if (input.type === 'BAG' && input.bag) {
        const data = bagData(input.bag)
        await tx.bagDetails.upsert({ where: { productId: id }, create: { productId: id, ...data }, update: data })
      } else await tx.bagDetails.deleteMany({ where: { productId: id } })
      if (input.type === 'COSMETIC' && input.cosmetic) {
        const data = cosmeticData(input.cosmetic)
        await tx.cosmeticDetails.upsert({ where: { productId: id }, create: { productId: id, ...data }, update: data })
      } else await tx.cosmeticDetails.deleteMany({ where: { productId: id } })

      // images: keep the ones still listed (in their new order), drop the rest, add new ones
      const byPublicId = new Map(existing.images.map((img) => [img.publicId, img]))
      const wanted = new Set(input.images.map((img) => img.publicId))
      const removed = existing.images.filter((img) => !wanted.has(img.publicId))
      if (removed.length) await tx.productImage.deleteMany({ where: { id: { in: removed.map((img) => img.id) } } })
      for (const [sortOrder, img] of input.images.entries()) {
        const old = byPublicId.get(img.publicId)
        if (!old) await tx.productImage.create({ data: { productId: id, url: img.url, publicId: img.publicId, sortOrder } })
        else if (old.sortOrder !== sortOrder || old.url !== img.url)
          await tx.productImage.update({ where: { id: old.id }, data: { sortOrder, url: img.url } })
      }

      const row = await tx.product.update({ where: { id }, data: scalars(input, brandId), include: productInclude })
      return { row, removed }
    })
    res.json(toProduct(row) satisfies Product)
    void removeUnusedFiles(removed.map((img) => img.publicId))
  })

  /** Soft delete: the product disappears from the catalogue; past sales keep their snapshot */
  router.delete('/:id', async (req, res) => {
    const { count } = await prisma.product.updateMany({
      where: { id: idParam(req), ...LIVE },
      data: { deletedAt: new Date() },
    })
    if (!count) throw notFound('ไม่พบสินค้า')
    res.status(204).end()
  })

  return router
}
