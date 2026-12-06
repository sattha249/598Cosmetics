import { existsSync } from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product, ProductInput } from '../src/contract.js'
import { prisma } from '../src/db.js'
import { bagInput, cosmeticInput, PNG_1PX, setupApi } from './helpers.js'

let api: Awaited<ReturnType<typeof setupApi>>
beforeEach(async () => {
  api = await setupApi()
})

const create = async (input: ProductInput) => {
  const res = await api.post('/api/products', input)
  expect(res.status, JSON.stringify(res.body)).toBe(201)
  return res.body as Product
}

const uploadPng = async () => {
  const res = await api.upload('/api/uploads/images').attach('file', PNG_1PX, { filename: 'a.png', contentType: 'image/png' })
  expect(res.status, JSON.stringify(res.body)).toBe(201)
  return res.body as { url: string; publicId: string }
}

describe('POST /api/products', () => {
  it('creates a bag with details, brand and images, and returns the full Product', async () => {
    const [a, b] = [await uploadPng(), await uploadPng()]
    const p = await create(bagInput({ images: [a, b] }))
    expect(p).toEqual({
      id: expect.any(Number),
      sku: 'BAG-00001',
      type: 'BAG',
      name: 'Chanel Classic Flap 25',
      brand: { id: expect.any(Number), name: 'Chanel' },
      description: 'สภาพดีมาก',
      price: 289000,
      costPrice: 231000,
      quantity: 1,
      status: 'ACTIVE',
      images: [
        { id: expect.any(Number), url: a.url, publicId: a.publicId, sortOrder: 0 },
        { id: expect.any(Number), url: b.url, publicId: b.publicId, sortOrder: 1 },
      ],
      bag: bagInput().bag,
      cosmetic: null,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    })
  })

  it('creates a cosmetic with date-only fields kept as YYYY-MM-DD', async () => {
    const p = await create(cosmeticInput())
    expect(p.cosmetic).toEqual(cosmeticInput().cosmetic)
    expect(p.bag).toBeNull()
  })

  it('reuses a brand whatever its case, and trims text', async () => {
    const first = await create(bagInput())
    const second = await create(bagInput({ sku: 'BAG-00002', brandName: '  chanel ', name: '  Boy Bag  ' }))
    expect(second.brand).toEqual(first.brand)
    expect(second.name).toBe('Boy Bag')
    expect(await prisma.brand.count()).toBe(1)
  })

  it('ignores details that do not match the type', async () => {
    const p = await create({ ...cosmeticInput({ type: 'OTHER', sku: 'OTH-00001' }), bag: bagInput().bag })
    expect(p.bag).toBeNull()
    expect(p.cosmetic).toBeNull()
  })

  it('refuses a duplicate SKU with the message the form shows', async () => {
    await create(bagInput())
    const res = await api.post('/api/products', bagInput({ name: 'อีกใบ' }))
    expect(res.status).toBe(409)
    expect(res.body).toEqual({ error: { code: 'CONFLICT', message: 'รหัสสินค้า BAG-00001 มีอยู่แล้ว' } })
  })

  it('validates like the form does', async () => {
    const res = await api.post('/api/products', {
      ...bagInput({ quantity: 2, price: 0 }),
      bag: { ...bagInput().bag!, productionYear: 1900 },
    })
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(res.body.error.fields).toMatchObject({
      price: 'ราคาต้องมากกว่า 0',
      quantity: 'กระเป๋ามือสองนับเป็นชิ้นเดียว (0 หรือ 1)',
      'bag.productionYear': 'ปีไม่ถูกต้อง',
    })

    const expiry = await api.post(
      '/api/products',
      cosmeticInput({ cosmetic: { ...cosmeticInput().cosmetic!, expiresAt: '2025-01-01' } }),
    )
    expect(expiry.body.error.fields).toEqual({ 'cosmetic.expiresAt': 'วันหมดอายุต้องหลังวันผลิต' })
  })

  it('refuses image URLs that are not https or a local upload', async () => {
    const res = await api.post('/api/products', bagInput({ images: [{ url: 'javascript:alert(1)', publicId: 'x' }] }))
    expect(res.status).toBe(400)
    expect(res.body.error.fields['images.0.url']).toBe('ที่อยู่รูปไม่ถูกต้อง')
  })
})

describe('GET /api/products', () => {
  beforeEach(async () => {
    await create(bagInput())
    await create(bagInput({ sku: 'BAG-00002', name: 'Hermès Kelly 28', brandName: 'Hermès', quantity: 0 }))
    await create(cosmeticInput({ status: 'INACTIVE' }))
    await create(cosmeticInput({ sku: 'OTH-00001', type: 'OTHER', name: 'Scarf', brandName: null, cosmetic: null }))
  })
  const skus = async (qs: string) => ((await api.get(`/api/products${qs}`)).body as Product[]).map((p) => p.sku)

  it('lists newest first', async () => {
    expect(await skus('')).toEqual(['OTH-00001', 'COS-00001', 'BAG-00002', 'BAG-00001'])
  })

  it('filters by type and status, SOLD_OUT meaning quantity 0', async () => {
    expect(await skus('?type=BAG')).toEqual(['BAG-00002', 'BAG-00001'])
    expect(await skus('?status=INACTIVE')).toEqual(['COS-00001'])
    expect(await skus('?status=SOLD_OUT')).toEqual(['BAG-00002'])
    expect(await skus('?type=ALL&status=ALL')).toHaveLength(4)
  })

  it('searches name, SKU and brand without caring about case', async () => {
    expect(await skus('?search=hermès')).toEqual(['BAG-00002'])
    expect(await skus('?search=cos-0')).toEqual(['COS-00001'])
    expect(await skus('?search=DIOR')).toEqual(['COS-00001'])
  })

  it('rejects an unknown filter value', async () => {
    expect((await api.get('/api/products?type=SHOES')).status).toBe(400)
  })

  it('counts per type', async () => {
    const res = await api.get('/api/products/counts')
    expect(res.body).toEqual({ ALL: 4, BAG: 2, COSMETIC: 1, OTHER: 1 })
  })
})

describe('GET /api/products/suggest-sku', () => {
  it('continues from the highest number for the type, deleted products included', async () => {
    expect((await api.get('/api/products/suggest-sku?type=BAG')).body).toEqual({ sku: 'BAG-00001' })
    const p = await create(bagInput({ sku: 'BAG-00041' }))
    await api.del(`/api/products/${p.id}`)
    expect((await api.get('/api/products/suggest-sku?type=BAG')).body).toEqual({ sku: 'BAG-00042' })
    expect((await api.get('/api/products/suggest-sku?type=COSMETIC')).body).toEqual({ sku: 'COS-00001' })
    expect((await api.get('/api/products/suggest-sku?type=OTHER')).body).toEqual({ sku: 'OTH-00001' })
  })
})

describe('PUT /api/products/:id', () => {
  it('updates fields and keeps image ids when only the order changes', async () => {
    const [a, b] = [await uploadPng(), await uploadPng()]
    const p = await create(bagInput({ images: [a, b] }))
    const res = await api.put(`/api/products/${p.id}`, bagInput({ price: 279000, images: [b, a] }))
    expect(res.status).toBe(200)
    const updated = res.body as Product
    expect(updated.price).toBe(279000)
    expect(updated.images.map((i) => [i.publicId, i.sortOrder])).toEqual([
      [b.publicId, 0],
      [a.publicId, 1],
    ])
    expect(updated.images.map((i) => i.id).sort()).toEqual(p.images.map((i) => i.id).sort())
    expect(Date.parse(updated.updatedAt)).toBeGreaterThanOrEqual(Date.parse(p.updatedAt))
  })

  it('deletes the file of a removed image', async () => {
    const [a, b] = [await uploadPng(), await uploadPng()]
    const p = await create(bagInput({ images: [a, b] }))
    const fileOf = (img: { publicId: string }) => path.join(process.env.UPLOAD_DIR!, img.publicId.replace('local/', ''))
    expect(existsSync(fileOf(b))).toBe(true)
    await api.put(`/api/products/${p.id}`, bagInput({ images: [a] })).expect(200)
    await vi.waitFor(() => expect(existsSync(fileOf(b))).toBe(false))
    expect(existsSync(fileOf(a))).toBe(true)
  })

  it('switching type replaces the details', async () => {
    const p = await create(bagInput())
    const res = await api.put(`/api/products/${p.id}`, cosmeticInput({ sku: p.sku }))
    expect(res.body.type).toBe('COSMETIC')
    expect(res.body.bag).toBeNull()
    expect(res.body.cosmetic).toEqual(cosmeticInput().cosmetic)
    expect(await prisma.bagDetails.count()).toBe(0)
  })

  it('allows keeping its own SKU but not taking another product’s', async () => {
    const a = await create(bagInput())
    await create(bagInput({ sku: 'BAG-00002' }))
    expect((await api.put(`/api/products/${a.id}`, bagInput())).status).toBe(200)
    const res = await api.put(`/api/products/${a.id}`, bagInput({ sku: 'BAG-00002' }))
    expect(res.status).toBe(409)
    expect(res.body.error.message).toBe('รหัสสินค้า BAG-00002 มีอยู่แล้ว')
  })

  it('is 404 for a missing product', async () => {
    const res = await api.put('/api/products/9999', bagInput())
    expect(res.status).toBe(404)
    expect(res.body.error.message).toBe('ไม่พบสินค้า')
  })
})

describe('DELETE /api/products/:id', () => {
  it('soft-deletes: gone from lists and counts, row kept for past sales', async () => {
    const p = await create(bagInput())
    expect((await api.del(`/api/products/${p.id}`)).status).toBe(204)
    expect((await api.get(`/api/products/${p.id}`)).status).toBe(404)
    expect((await api.get('/api/products')).body).toEqual([])
    expect((await api.get('/api/products/counts')).body.ALL).toBe(0)
    expect((await prisma.product.findUniqueOrThrow({ where: { id: p.id } })).deletedAt).toBeInstanceOf(Date)
    expect((await api.del(`/api/products/${p.id}`)).status).toBe(404)
  })
})

describe('GET /api/brands', () => {
  it('lists brands sorted by name', async () => {
    await create(bagInput({ brandName: 'loewe' }))
    await create(bagInput({ sku: 'BAG-00002', brandName: 'Celine' }))
    await create(bagInput({ sku: 'BAG-00003', brandName: 'Hermès' }))
    const res = await api.get('/api/brands')
    expect(res.body.map((b: { name: string }) => b.name)).toEqual(['Celine', 'Hermès', 'loewe'])
  })
})

describe('POST /api/uploads/images', () => {
  it('stores the image and serves it back', async () => {
    const img = await uploadPng()
    expect(img.url).toMatch(/^\/uploads\/[0-9a-f-]{36}\.png$/)
    expect(img.publicId).toBe(`local/${img.url.split('/').pop()}`)
    const file = await api.get(img.url)
    expect(file.status).toBe(200)
    expect(file.headers['content-type']).toBe('image/png')
  })

  it('judges the file by its content, not its name', async () => {
    const res = await api
      .upload('/api/uploads/images')
      .attach('file', Buffer.from('<svg onload=alert(1)>'), { filename: 'x.png', contentType: 'image/png' })
    expect(res.status).toBe(400)
    expect(res.body.error.message).toBe('รองรับเฉพาะไฟล์รูป JPG, PNG, WebP หรือ AVIF')
  })

  it('refuses files over 5 MB', async () => {
    const big = Buffer.concat([PNG_1PX, Buffer.alloc(5 * 1024 * 1024)])
    const res = await api.upload('/api/uploads/images').attach('file', big, { filename: 'big.png', contentType: 'image/png' })
    expect(res.status).toBe(413)
    expect(res.body.error.message).toBe('ไฟล์ใหญ่เกิน 5 MB')
  })

  it('needs the file in the "file" field', async () => {
    expect((await api.upload('/api/uploads/images').attach('image', PNG_1PX, 'a.png')).status).toBe(400)
    expect((await api.upload('/api/uploads/images')).status).toBe(400)
  })
})
