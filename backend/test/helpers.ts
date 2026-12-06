import request from 'supertest'
import { createApp } from '../src/app.js'
import type { ProductInput, ProductType } from '../src/contract.js'
import { prisma } from '../src/db.js'
import type { OrderStatus, SalesChannel } from '../src/generated/prisma/client.js'
import { hashPassword } from '../src/lib/auth.js'

export const ADMIN = { email: 'admin@test.local', password: 'correct-horse-598', name: 'แอดมินทดสอบ' }

export async function resetDb() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE order_items, orders, import_batches, customers, product_images, bag_details, cosmetic_details, products, brands, admin_users RESTART IDENTITY CASCADE',
  )
}

/** Clean database, one admin, an app, and request helpers that send the admin's token */
export async function setupApi() {
  await resetDb()
  const admin = await prisma.adminUser.create({
    data: { email: ADMIN.email, passwordHash: await hashPassword(ADMIN.password), name: ADMIN.name },
  })
  const app = createApp()
  const login = await request(app).post('/api/auth/login').send({ email: ADMIN.email, password: ADMIN.password })
  const token: string = login.body.token
  const auth = { Authorization: `Bearer ${token}` }
  return {
    app,
    admin,
    token,
    get: (url: string) => request(app).get(url).set(auth),
    post: (url: string, body?: object) => request(app).post(url).set(auth).send(body),
    put: (url: string, body?: object) => request(app).put(url).set(auth).send(body),
    del: (url: string) => request(app).delete(url).set(auth),
    upload: (url: string) => request(app).post(url).set(auth),
  }
}

export function bagInput(overrides: Partial<ProductInput> = {}): ProductInput {
  return {
    sku: 'BAG-00001',
    type: 'BAG',
    name: 'Chanel Classic Flap 25',
    brandName: 'Chanel',
    description: 'สภาพดีมาก',
    price: 289000,
    costPrice: 231000,
    quantity: 1,
    status: 'ACTIVE',
    images: [],
    bag: {
      model: 'Classic Flap',
      conditionGrade: 'A',
      conditionNote: null,
      serialNo: 'AB1234',
      color: 'Black',
      material: 'Caviar',
      size: '25 cm',
      productionYear: 2021,
      includedItems: ['BOX', 'DUST_BAG'],
      authenticationNote: 'ตรวจแท้โดยทีมร้าน',
    },
    cosmetic: null,
    ...overrides,
  }
}

export function cosmeticInput(overrides: Partial<ProductInput> = {}): ProductInput {
  return {
    sku: 'COS-00001',
    type: 'COSMETIC',
    name: 'Rouge Dior 999',
    brandName: 'Dior',
    description: null,
    price: 1650,
    costPrice: 990,
    quantity: 12,
    status: 'ACTIVE',
    images: [],
    bag: null,
    cosmetic: {
      sizeLabel: '3.5 g',
      shade: '999',
      lotNo: 'L2501A',
      manufacturedAt: '2026-01-15',
      expiresAt: '2028-01-15',
      fdaNotificationNo: '10-1-6600000',
    },
    ...overrides,
  }
}

interface LineFixture {
  productId?: number | null
  productName?: string
  productType?: ProductType
  brandName?: string | null
  quantity?: number
  unitPrice: number
  unitCost?: number | null
}

let orderSeq = 0
/** Inserts an order the way the owner's import would: snapshot lines, totals that add up */
export async function createOrder(o: {
  orderedAt: Date
  status?: OrderStatus
  channel?: SalesChannel
  customerId?: number | null
  shippingFee?: number
  items: LineFixture[]
}) {
  const items = o.items.map((it) => {
    const quantity = it.quantity ?? 1
    return {
      productId: it.productId ?? null,
      sku: null,
      productName: it.productName ?? 'สินค้าทดสอบ',
      productType: it.productType ?? 'COSMETIC',
      brandName: it.brandName === undefined ? 'Dior' : it.brandName,
      quantity,
      unitPrice: it.unitPrice,
      unitCost: it.unitCost ?? null,
      lineTotal: it.unitPrice * quantity,
    }
  })
  const subtotal = items.reduce((s, it) => s + it.lineTotal, 0)
  const shippingFee = o.shippingFee ?? 0
  return prisma.order.create({
    data: {
      orderNo: `SO-TEST-${String(++orderSeq).padStart(4, '0')}`,
      customerId: o.customerId ?? null,
      channel: o.channel ?? 'INSTAGRAM',
      status: o.status ?? 'COMPLETED',
      orderedAt: o.orderedAt,
      subtotal,
      shippingFee,
      total: subtotal + shippingFee,
      source: 'IMPORT',
      items: { create: items },
    },
  })
}

/** A tiny valid PNG (1×1) */
export const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

export const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000)
export const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000)
