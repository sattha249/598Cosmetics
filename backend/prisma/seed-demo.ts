/**
 * DEV ONLY: fills a LOCAL database with made-up products, customers and about
 * two years of orders, so every screen has something to show while building.
 * It wipes the catalogue and sales tables first (admin accounts are kept).
 *
 *   npm run db:demo
 *
 * Refuses to run against anything but a database on this machine, and in
 * production. The figures shown to the bank must be the shop's real sales.
 */
import { prisma } from '../src/db.js'
import { env } from '../src/env.js'
import { parseDateOnly } from '../src/lib/time.js'
import { brands, customers, orders, products } from './demo-data.js'

const host = new URL(env.DATABASE_URL).hostname
if (env.NODE_ENV === 'production' || !['localhost', '127.0.0.1', '::1', '[::1]'].includes(host)) {
  console.error(`Refusing to load demo data into ${host} (NODE_ENV=${env.NODE_ENV}). Local databases only.`)
  process.exit(1)
}

const chunk = <T>(arr: T[], size = 500) =>
  Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, (i + 1) * size))

await prisma.$executeRawUnsafe(
  'TRUNCATE order_items, orders, import_batches, customers, product_images, bag_details, cosmetic_details, products, brands RESTART IDENTITY CASCADE',
)

await prisma.brand.createMany({ data: brands.map((b) => ({ id: b.id, name: b.name })) })

await prisma.product.createMany({
  data: products.map((p) => ({
    id: p.id,
    sku: p.sku,
    type: p.type,
    name: p.name,
    brandId: p.brand?.id ?? null,
    description: p.description,
    price: p.price,
    costPrice: p.costPrice,
    quantity: p.quantity,
    status: p.status,
    createdAt: new Date(p.createdAt),
    updatedAt: new Date(p.updatedAt),
  })),
})
await prisma.bagDetails.createMany({
  data: products.flatMap((p) => (p.bag ? [{ productId: p.id, ...p.bag }] : [])),
})
await prisma.cosmeticDetails.createMany({
  data: products.flatMap((p) =>
    p.cosmetic
      ? [
          {
            productId: p.id,
            ...p.cosmetic,
            manufacturedAt: parseDateOnly(p.cosmetic.manufacturedAt),
            expiresAt: parseDateOnly(p.cosmetic.expiresAt),
          },
        ]
      : [],
  ),
})

await prisma.customer.createMany({
  data: customers.map((c) => ({ ...c, createdAt: new Date(c.createdAt) })),
})

for (const part of chunk(orders)) {
  await prisma.order.createMany({
    data: part.map(({ items: _items, customer, orderedAt, paidAt, ...o }) => ({
      ...o,
      customerId: customer?.id ?? null,
      orderedAt: new Date(orderedAt),
      paidAt: paidAt ? new Date(paidAt) : null,
    })),
  })
}
const items = orders.flatMap((o) => o.items.map((it) => ({ ...it, orderId: o.id })))
for (const part of chunk(items)) await prisma.orderItem.createMany({ data: part })

// rows were inserted with their ids, so move each id sequence past them
for (const table of ['brands', 'products', 'customers', 'orders', 'order_items']) {
  await prisma.$executeRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), COALESCE((SELECT MAX(id) FROM "${table}"), 0) + 1, false)`,
  )
}

console.log(
  `Demo data loaded: ${brands.length} brands, ${products.length} products, ${customers.length} customers, ${orders.length} orders, ${items.length} order lines.`,
)
await prisma.$disconnect()
