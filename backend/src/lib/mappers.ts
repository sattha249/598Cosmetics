/**
 * Database rows → API shapes (src/contract.ts). Every response goes through
 * one of these, so the contract types are checked by the compiler, not by hand.
 */
import type {
  Brand as BrandDto,
  Customer as CustomerDto,
  Order as OrderDto,
  OrderItem as OrderItemDto,
  Product as ProductDto,
  SessionUser,
} from '../contract.js'
import type { Prisma } from '../generated/prisma/client.js'
import { dateOnly } from './time.js'

type Decimal = Prisma.Decimal
const num = (d: Decimal) => d.toNumber()
const numOrNull = (d: Decimal | null) => (d == null ? null : d.toNumber())

// ------------------------------------------------------------------ products
/** Prisma `include` that loads everything a Product response needs */
export const productInclude = {
  brand: true,
  bag: true,
  cosmetic: true,
  images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.ProductInclude

export type ProductRow = Prisma.ProductGetPayload<{ include: typeof productInclude }>

export const toBrand = (b: { id: number; name: string }): BrandDto => ({ id: b.id, name: b.name })

export function toProduct(p: ProductRow): ProductDto {
  return {
    id: p.id,
    sku: p.sku,
    type: p.type,
    name: p.name,
    brand: p.brand ? toBrand(p.brand) : null,
    description: p.description,
    price: num(p.price),
    costPrice: numOrNull(p.costPrice),
    quantity: p.quantity,
    status: p.status,
    images: p.images.map((img) => ({ id: img.id, url: img.url, publicId: img.publicId, sortOrder: img.sortOrder })),
    bag: p.bag
      ? {
          model: p.bag.model,
          conditionGrade: p.bag.conditionGrade,
          conditionNote: p.bag.conditionNote,
          serialNo: p.bag.serialNo,
          color: p.bag.color,
          material: p.bag.material,
          size: p.bag.size,
          productionYear: p.bag.productionYear,
          includedItems: p.bag.includedItems,
          authenticationNote: p.bag.authenticationNote,
        }
      : null,
    cosmetic: p.cosmetic
      ? {
          sizeLabel: p.cosmetic.sizeLabel,
          shade: p.cosmetic.shade,
          lotNo: p.cosmetic.lotNo,
          manufacturedAt: dateOnly(p.cosmetic.manufacturedAt),
          expiresAt: dateOnly(p.cosmetic.expiresAt),
          fdaNotificationNo: p.cosmetic.fdaNotificationNo,
        }
      : null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }
}

// ------------------------------------------------------------------ orders
/** Prisma `include` that loads everything an Order response needs */
export const orderInclude = {
  customer: { select: { id: true, name: true, phone: true } },
  items: {
    orderBy: { id: 'asc' },
    include: {
      product: {
        select: { images: { select: { url: true }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], take: 1 } },
      },
    },
  },
} satisfies Prisma.OrderInclude

export type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>

function toOrderItem(it: OrderRow['items'][number]): OrderItemDto {
  return {
    id: it.id,
    productId: it.productId,
    sku: it.sku,
    productName: it.productName,
    productType: it.productType,
    brandName: it.brandName,
    quantity: it.quantity,
    unitPrice: num(it.unitPrice),
    unitCost: numOrNull(it.unitCost),
    lineTotal: num(it.lineTotal),
    imageUrl: it.product?.images[0]?.url ?? null,
  }
}

export function toOrder(o: OrderRow): OrderDto {
  return {
    id: o.id,
    orderNo: o.orderNo,
    customer: o.customer ? { id: o.customer.id, name: o.customer.name, phone: o.customer.phone } : null,
    channel: o.channel,
    status: o.status,
    orderedAt: o.orderedAt.toISOString(),
    paidAt: o.paidAt?.toISOString() ?? null,
    paymentMethod: o.paymentMethod,
    subtotal: num(o.subtotal),
    shippingFee: num(o.shippingFee),
    total: num(o.total),
    shippingName: o.shippingName,
    shippingPhone: o.shippingPhone,
    shippingAddress: o.shippingAddress,
    carrier: o.carrier,
    trackingNo: o.trackingNo,
    note: o.note,
    source: o.source,
    items: o.items.map(toOrderItem),
  }
}

// ------------------------------------------------------------------ customers & users
export function toCustomer(c: Prisma.CustomerGetPayload<object>): CustomerDto {
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    email: c.email,
    socialHandle: c.socialHandle,
    address: c.address,
    note: c.note,
    createdAt: c.createdAt.toISOString(),
  }
}

export const toSessionUser = (u: { id: number; name: string; email: string }): SessionUser => ({
  id: u.id,
  name: u.name,
  email: u.email,
})
