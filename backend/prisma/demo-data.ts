/**
 * DEV-ONLY demo data for a local database (npm run db:demo). Not real sales.
 * Deterministic (seeded) so screenshots stay stable. Shapes follow the API
 * contract; prisma/seed-demo.ts writes them into the tables.
 */
import type {
  BagCondition,
  BagIncludedItem,
  Brand,
  Customer,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductType,
  SalesChannel,
} from '../src/contract.js'
import { bangkokYmd } from '../src/lib/time.js'

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(598)
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)]!
const between = (min: number, max: number) => Math.floor(min + rand() * (max - min + 1))
const roundTo = (n: number, step: number) => Math.round(n / step) * step
function weighted<T>(entries: ReadonlyArray<readonly [T, number]>): T {
  const total = entries.reduce((s, [, w]) => s + w, 0)
  let r = rand() * total
  for (const [v, w] of entries) {
    r -= w
    if (r <= 0) return v
  }
  return entries[entries.length - 1]![0]
}

const NOW = new Date()
const isoDaysAgo = (days: number, hour = between(9, 22), minute = between(0, 59)) => {
  const d = new Date(NOW)
  d.setDate(d.getDate() - days)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}
const ymdFromNow = (days: number) => {
  const d = new Date(NOW)
  d.setDate(d.getDate() + days)
  return bangkokYmd(d)
}

// ---------------------------------------------------------------- brands
const BRAND_NAMES = [
  'Chanel',
  'Louis Vuitton',
  'Hermès',
  'Dior',
  'Gucci',
  'Prada',
  'Celine',
  'Bottega Veneta',
  'Saint Laurent',
  'Loewe',
  'Estée Lauder',
  'SK-II',
  'La Mer',
  'MAC',
  'NARS',
  'Charlotte Tilbury',
  'Lancôme',
  'Shiseido',
  'Jo Malone London',
  'Le Labo',
] as const
export const brands: Brand[] = BRAND_NAMES.map((name, i) => ({ id: i + 1, name }))
const brandByName = (name: string) => brands.find((b) => b.name === name)!

// ---------------------------------------------------------------- products
interface BagSeed {
  brand: string
  name: string
  model: string
  price: number
  material: string
  color: string
  size: string
}
const BAGS: BagSeed[] = [
  { brand: 'Chanel', name: 'Chanel Classic Flap Medium', model: 'Classic Flap 25', price: 289000, material: 'Caviar', color: 'Black / GHW', size: '25 × 16 × 6.5 cm' },
  { brand: 'Chanel', name: 'Chanel Boy Bag Old Medium', model: 'Boy Bag 25', price: 168000, material: 'Lambskin', color: 'Beige', size: '25 × 15 × 9 cm' },
  { brand: 'Chanel', name: 'Chanel 19 Wallet on Chain', model: 'Chanel 19 WOC', price: 112000, material: 'Lambskin', color: 'Navy', size: '19 × 12 × 3.5 cm' },
  { brand: 'Louis Vuitton', name: 'Louis Vuitton Neverfull MM', model: 'Neverfull MM', price: 52900, material: 'Monogram Canvas', color: 'Monogram / Beige', size: '31 × 28 × 14 cm' },
  { brand: 'Louis Vuitton', name: 'Louis Vuitton Speedy Bandoulière 25', model: 'Speedy B 25', price: 61500, material: 'Damier Ebene', color: 'Ebene', size: '25 × 19 × 15 cm' },
  { brand: 'Louis Vuitton', name: 'Louis Vuitton Pochette Métis', model: 'Pochette Métis', price: 79000, material: 'Monogram Reverse', color: 'Monogram', size: '25 × 19 × 7 cm' },
  { brand: 'Louis Vuitton', name: 'Louis Vuitton Alma BB', model: 'Alma BB', price: 48500, material: 'Epi Leather', color: 'Noir', size: '23.5 × 17.5 × 11.5 cm' },
  { brand: 'Hermès', name: 'Hermès Picotin Lock 18', model: 'Picotin 18', price: 156000, material: 'Clémence', color: 'Gold / PHW', size: '18 × 18 × 13 cm' },
  { brand: 'Hermès', name: 'Hermès Evelyne TPM', model: 'Evelyne 16', price: 98000, material: 'Clémence', color: 'Étoupe', size: '16 × 18 × 5 cm' },
  { brand: 'Hermès', name: 'Hermès Lindy 26', model: 'Lindy 26', price: 285000, material: 'Swift', color: 'Bleu Nuit', size: '26 × 18 × 13 cm' },
  { brand: 'Dior', name: 'Lady Dior Medium', model: 'Lady Dior M', price: 189000, material: 'Cannage Lambskin', color: 'Black / LGHW', size: '24 × 20 × 11 cm' },
  { brand: 'Dior', name: 'Dior Saddle Bag Mini', model: 'Saddle Mini', price: 86000, material: 'Oblique Jacquard', color: 'Blue Oblique', size: '19.5 × 16 × 5 cm' },
  { brand: 'Gucci', name: 'Gucci GG Marmont Small', model: 'GG Marmont 26', price: 42900, material: 'Matelassé Leather', color: 'Dusty Pink', size: '26 × 15 × 7 cm' },
  { brand: 'Gucci', name: 'Gucci Horsebit 1955 Mini', model: 'Horsebit 1955', price: 38500, material: 'GG Supreme', color: 'Beige / Ebony', size: '20 × 14 × 5 cm' },
  { brand: 'Prada', name: 'Prada Re-Edition 2005', model: 'Re-Edition 2005', price: 36900, material: 'Re-Nylon', color: 'Black', size: '22 × 18 × 6.5 cm' },
  { brand: 'Prada', name: 'Prada Galleria Saffiano Small', model: 'Galleria S', price: 58000, material: 'Saffiano', color: 'Caramel', size: '28 × 20 × 12 cm' },
  { brand: 'Celine', name: 'Celine Triomphe Teen', model: 'Triomphe Teen', price: 109000, material: 'Shiny Calfskin', color: 'Tan', size: '18.5 × 14 × 6 cm' },
  { brand: 'Celine', name: 'Celine Belt Bag Nano', model: 'Belt Nano', price: 54000, material: 'Grained Calfskin', color: 'Light Taupe', size: '20 × 20 × 10 cm' },
  { brand: 'Bottega Veneta', name: 'Bottega Veneta Jodie Mini', model: 'Jodie Mini', price: 74000, material: 'Intrecciato Nappa', color: 'Fondant', size: '28 × 23 × 8 cm' },
  { brand: 'Saint Laurent', name: 'Saint Laurent Loulou Small', model: 'Loulou S', price: 49500, material: 'Matelassé Leather', color: 'Black / Silver', size: '23 × 17 × 9 cm' },
  { brand: 'Loewe', name: 'Loewe Puzzle Small', model: 'Puzzle S', price: 82000, material: 'Classic Calfskin', color: 'Tan', size: '24 × 16.5 × 10.5 cm' },
  { brand: 'Loewe', name: 'Loewe Flamenco Clutch Mini', model: 'Flamenco Mini', price: 63000, material: 'Nappa', color: 'Ochre', size: '24 × 14 × 8 cm' },
]

interface CosmeticSeed {
  brand: string
  name: string
  size: string
  shade?: string
  price: number
}
const COSMETICS: CosmeticSeed[] = [
  { brand: 'Estée Lauder', name: 'Advanced Night Repair Serum', size: '50 ml', price: 4350 },
  { brand: 'Estée Lauder', name: 'Double Wear Foundation', size: '30 ml', shade: '1W2 Sand', price: 1950 },
  { brand: 'SK-II', name: 'Facial Treatment Essence', size: '230 ml', price: 7900 },
  { brand: 'SK-II', name: 'Skinpower Advanced Cream', size: '50 g', price: 6200 },
  { brand: 'La Mer', name: 'Crème de la Mer', size: '30 ml', price: 9800 },
  { brand: 'La Mer', name: 'The Treatment Lotion', size: '150 ml', price: 6900 },
  { brand: 'MAC', name: 'Retro Matte Lipstick', size: '3 g', shade: 'Ruby Woo', price: 990 },
  { brand: 'MAC', name: 'Studio Fix Fluid SPF 15', size: '30 ml', shade: 'NC25', price: 1750 },
  { brand: 'NARS', name: 'Radiant Creamy Concealer', size: '6 ml', shade: 'Custard', price: 1350 },
  { brand: 'NARS', name: 'Blush', size: '4.8 g', shade: 'Orgasm', price: 1450 },
  { brand: 'Charlotte Tilbury', name: 'Matte Revolution Lipstick', size: '3.5 g', shade: 'Pillow Talk', price: 1390 },
  { brand: 'Charlotte Tilbury', name: 'Airbrush Flawless Setting Spray', size: '100 ml', price: 1650 },
  { brand: 'Lancôme', name: 'Advanced Génifique Serum', size: '50 ml', price: 4200 },
  { brand: 'Lancôme', name: 'Teint Idole Ultra Wear', size: '30 ml', shade: '210C', price: 2100 },
  { brand: 'Shiseido', name: 'Ultimune Power Infusing Serum', size: '50 ml', price: 3600 },
  { brand: 'Shiseido', name: 'Synchro Skin Self-Refreshing Foundation', size: '30 ml', shade: '220 Linen', price: 2200 },
  { brand: 'Dior', name: 'Dior Addict Lip Glow', size: '3.2 g', shade: '001 Pink', price: 1550 },
  { brand: 'Dior', name: 'Capture Totale Le Sérum', size: '50 ml', price: 5900 },
  { brand: 'Chanel', name: 'Rouge Allure Velvet', size: '3.5 g', shade: '58 Rouge Vie', price: 1750 },
  { brand: 'Chanel', name: 'Les Beiges Healthy Glow Foundation', size: '30 ml', shade: 'B20', price: 2600 },
]

interface OtherSeed {
  brand: string
  name: string
  price: number
}
const OTHERS: OtherSeed[] = [
  { brand: 'Chanel', name: 'Chanel Classic Card Holder', price: 21500 },
  { brand: 'Louis Vuitton', name: 'Louis Vuitton Bandeau Monogram Confidential', price: 9800 },
  { brand: 'Hermès', name: 'Hermès Twilly Silk', price: 7900 },
  { brand: 'Gucci', name: 'Gucci GG Marmont Card Case', price: 11900 },
  { brand: 'Jo Malone London', name: 'Wood Sage & Sea Salt Cologne 100 ml', price: 5600 },
  { brand: 'Le Labo', name: 'Santal 33 Eau de Parfum 50 ml', price: 8900 },
  { brand: 'Dior', name: 'Dior Book Tote Keyring', price: 14500 },
  { brand: 'Prada', name: 'Prada Saffiano Key Pouch', price: 8400 },
]

const CONDITION_WEIGHTS: ReadonlyArray<readonly [BagCondition, number]> = [
  ['N', 1],
  ['S', 4],
  ['A', 6],
  ['AB', 4],
  ['B', 2],
  ['C', 0.5],
]

let productId = 0
const skuCounter: Record<ProductType, number> = { BAG: 0, COSMETIC: 0, OTHER: 0 }
const SKU_PREFIX: Record<ProductType, string> = { BAG: 'BAG', COSMETIC: 'COS', OTHER: 'OTH' }
export const nextSku = (type: ProductType) => `${SKU_PREFIX[type]}-${String(++skuCounter[type]).padStart(5, '0')}`

function baseProduct(type: ProductType, brand: string, name: string, price: number, createdDaysAgo: number) {
  const created = isoDaysAgo(createdDaysAgo)
  return {
    id: ++productId,
    sku: nextSku(type),
    type,
    name,
    brand: brandByName(brand),
    price,
    costPrice: roundTo(price * (type === 'BAG' ? 0.72 + rand() * 0.1 : 0.55 + rand() * 0.12), 10),
    status: 'ACTIVE' as const,
    images: [],
    createdAt: created,
    updatedAt: created,
  }
}

export const products: Product[] = [
  ...BAGS.map((b, i): Product => {
    const included: BagIncludedItem[] = ['DUST_BAG']
    if (rand() > 0.35) included.unshift('BOX')
    if (rand() > 0.55) included.push('RECEIPT')
    if (rand() > 0.6) included.push('CERTIFICATE')
    if (b.brand === 'Chanel') included.push('AUTH_CARD')
    const grade = weighted(CONDITION_WEIGHTS)
    return {
      ...baseProduct('BAG', b.brand, b.name, b.price, between(3, 220)),
      description: `${b.name} สี ${b.color} วัสดุ ${b.material} สภาพเกรด ${grade} ตรวจสอบของแท้ก่อนส่งทุกใบ`,
      quantity: i % 5 === 3 ? 0 : 1,
      status: i % 9 === 7 ? 'INACTIVE' : 'ACTIVE',
      bag: {
        model: b.model,
        conditionGrade: grade,
        conditionNote: grade === 'AB' || grade === 'B' ? 'มุมกระเป๋ามีรอยถลอกเล็กน้อย ด้านในสะอาด' : null,
        serialNo: `${String.fromCharCode(65 + between(0, 25))}${String.fromCharCode(65 + between(0, 25))}${between(1000, 9999)}`,
        color: b.color,
        material: b.material,
        size: b.size,
        productionYear: between(2016, 2024),
        includedItems: included,
        authenticationNote: rand() > 0.5 ? 'ตรวจแท้โดย Entrupy' : 'ตรวจแท้โดยทีมร้าน',
      },
      cosmetic: null,
    }
  }),
  ...COSMETICS.map((c, i): Product => {
    const expiresIn = i % 7 === 2 ? between(12, 50) : between(120, 900)
    return {
      ...baseProduct('COSMETIC', c.brand, c.shade ? `${c.name} — ${c.shade}` : c.name, c.price, between(3, 200)),
      description: `${c.brand} ${c.name} ขนาด ${c.size} ของแท้ฉลากไทย มีเลขจดแจ้ง อย.`,
      quantity: i % 6 === 4 ? between(1, 2) : between(4, 24),
      status: 'ACTIVE',
      bag: null,
      cosmetic: {
        sizeLabel: c.size,
        shade: c.shade ?? null,
        lotNo: `L${between(2400, 2699)}${String.fromCharCode(65 + between(0, 5))}`,
        manufacturedAt: ymdFromNow(-between(60, 400)),
        expiresAt: ymdFromNow(expiresIn),
        fdaNotificationNo: `10-1-${between(6500000, 6699999)}`,
      },
    }
  }),
  ...OTHERS.map(
    (o, i): Product => ({
      ...baseProduct('OTHER', o.brand, o.name, o.price, between(3, 200)),
      description: `${o.name} ของแท้ สภาพดี`,
      quantity: i % 4 === 1 ? 1 : between(2, 6),
      status: 'ACTIVE',
      bag: null,
      cosmetic: null,
    }),
  ),
]
export const deletedProductIds = new Set<number>()

// ---------------------------------------------------------------- customers
const FIRST = ['กัญญา', 'ณัฐธิดา', 'พิมพ์ชนก', 'ศิริพร', 'อรอุมา', 'ธนพร', 'ปวีณา', 'ชนิดา', 'วรรณิภา', 'สุภาวดี', 'กมลชนก', 'ภัทรา', 'จิราพร', 'นภัสสร', 'ธิดารัตน์', 'อัญชลี', 'ปิยะนุช', 'สุนิสา', 'ธนกฤต', 'ณัฐพล', 'วรเมธ', 'พัชราภา', 'เบญญาภา', 'ศุภิสรา'] as const
const LAST = ['ศรีสุข', 'วงศ์ใหญ่', 'ทองดี', 'จันทร์เพ็ญ', 'รัตนพงษ์', 'สุวรรณรัตน์', 'พงษ์ไพบูลย์', 'เลิศวิริยะ', 'อินทรประเสริฐ', 'ชัยมงคล', 'ประเสริฐศรี', 'แก้วมณี', 'ธนากร', 'บุญเรือง'] as const
const DISTRICTS = ['เขตวัฒนา กรุงเทพฯ 10110', 'เขตปทุมวัน กรุงเทพฯ 10330', 'เขตบางรัก กรุงเทพฯ 10500', 'อ.เมือง เชียงใหม่ 50000', 'อ.เมือง ขอนแก่น 40000', 'เขตจตุจักร กรุงเทพฯ 10900', 'อ.หาดใหญ่ สงขลา 90110', 'อ.เมือง นนทบุรี 11000', 'เขตห้วยขวาง กรุงเทพฯ 10310', 'อ.บางละมุง ชลบุรี 20150'] as const

export const customers: Customer[] = Array.from({ length: 72 }, (_, i) => {
  const name = `${pick(FIRST)} ${pick(LAST)}`
  return {
    id: i + 1,
    name,
    phone: `08${between(1, 9)}-${between(100, 999)}-${between(1000, 9999)}`,
    email: rand() > 0.5 ? `customer${i + 1}@example.com` : null,
    socialHandle: rand() > 0.3 ? `@${['mild', 'ploy', 'fern', 'bow', 'pim', 'nam', 'mint', 'kwan', 'praew', 'ying'][i % 10]}.${between(10, 99)}` : null,
    address: `${between(1, 499)}/${between(1, 99)} ซอย${between(1, 60)} ${pick(DISTRICTS)}`,
    note: null,
    createdAt: isoDaysAgo(between(30, 420)),
  }
})

// ---------------------------------------------------------------- orders
const CHANNEL_WEIGHTS: ReadonlyArray<readonly [SalesChannel, number]> = [
  ['INSTAGRAM', 30],
  ['LINE', 25],
  ['FACEBOOK', 14],
  ['TIKTOK', 11],
  ['SHOPEE', 8],
  ['WALK_IN', 6],
  ['LAZADA', 4],
  ['OTHER', 2],
]
const PAYMENT_WEIGHTS: ReadonlyArray<readonly [PaymentMethod, number]> = [
  ['BANK_TRANSFER', 45],
  ['PROMPTPAY', 30],
  ['CREDIT_CARD', 15],
  ['COD', 6],
  ['CASH', 4],
]
const CARRIERS = ['Kerry Express', 'Flash Express', 'ไปรษณีย์ไทย EMS', 'J&T Express'] as const

const sellable = products
type Line = Omit<OrderItem, 'id' | 'imageUrl'>

function lineFor(p: Product, qty: number): Line {
  return {
    productId: p.id,
    sku: p.sku,
    productName: p.name,
    productType: p.type,
    brandName: p.brand?.name ?? null,
    quantity: qty,
    unitPrice: p.price,
    unitCost: p.costPrice,
    lineTotal: p.price * qty,
  }
}

/** Older bag sales: snapshot-only items (bag already sold, not in catalogue) */
function historicalBag(): Line {
  const b = pick(BAGS)
  const price = roundTo(b.price * (0.85 + rand() * 0.25), 500)
  return {
    productId: null,
    sku: null,
    productName: b.name,
    productType: 'BAG',
    brandName: b.brand,
    quantity: 1,
    unitPrice: price,
    unitCost: rand() > 0.15 ? roundTo(price * (0.72 + rand() * 0.1), 10) : null,
    lineTotal: price,
  }
}

const DAYS = 790
let orderId = 0
let itemId = 0
export type DemoOrder = Omit<Order, 'items'> & { items: Array<Line & { id: number }> }
export const orders: DemoOrder[] = []

for (let day = DAYS; day >= 0; day--) {
  // demand grows over time with a weekend bump and a year-end season
  const progress = 1 - day / DAYS
  const d = new Date(NOW)
  d.setDate(d.getDate() - day)
  const weekend = d.getDay() === 0 || d.getDay() === 6 ? 1.35 : 1
  const season = [11, 0].includes(d.getMonth()) ? 1.3 : d.getMonth() === 3 ? 1.15 : 1
  const expected = (0.55 + progress * 1.6) * weekend * season
  const count = Math.max(0, Math.round(expected + (rand() - 0.5) * 1.6))

  for (let k = 0; k < count; k++) {
    const lines: Line[] = []
    const kind = weighted<ProductType>([
      ['BAG', 28],
      ['COSMETIC', 58],
      ['OTHER', 14],
    ])
    if (kind === 'BAG') {
      lines.push(rand() > 0.35 || day < 20 ? historicalBag() : lineFor(pick(sellable.filter((p) => p.type === 'BAG')), 1))
    } else {
      const pool = sellable.filter((p) => p.type === kind)
      const n = weighted<number>([
        [1, 55],
        [2, 30],
        [3, 15],
      ])
      const used = new Set<number>()
      for (let j = 0; j < n; j++) {
        const p = pick(kind === 'OTHER' && j > 0 ? sellable.filter((x) => x.type === 'COSMETIC') : pool)
        if (used.has(p.id)) continue
        used.add(p.id)
        lines.push(lineFor(p, p.type === 'COSMETIC' ? weighted<number>([[1, 70], [2, 22], [3, 8]]) : 1))
      }
    }

    const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0)
    const channel = weighted(CHANNEL_WEIGHTS)
    const shippingFee = channel === 'WALK_IN' ? 0 : subtotal >= 3000 ? 0 : 60
    const status: OrderStatus =
      rand() < 0.035
        ? 'CANCELLED'
        : day <= 1
          ? weighted<OrderStatus>([['PENDING', 3], ['PAID', 3], ['SHIPPED', 1]])
          : day <= 4
            ? weighted<OrderStatus>([['PAID', 1], ['SHIPPED', 3], ['COMPLETED', 1]])
            : 'COMPLETED'
    const orderedAt = isoDaysAgo(day)
    const customer = rand() > 0.06 ? pick(customers) : null
    const id = ++orderId
    const ymd = orderedAt.slice(0, 7).replace('-', '')
    orders.push({
      id,
      orderNo: `SO-${ymd}-${String(id).padStart(4, '0')}`,
      customer: customer ? { id: customer.id, name: customer.name, phone: customer.phone } : null,
      channel,
      status,
      orderedAt,
      paidAt: status === 'PENDING' || status === 'CANCELLED' ? null : orderedAt,
      paymentMethod: status === 'PENDING' ? null : channel === 'WALK_IN' ? 'CASH' : weighted(PAYMENT_WEIGHTS),
      subtotal,
      shippingFee,
      total: subtotal + shippingFee,
      shippingName: channel === 'WALK_IN' ? null : (customer?.name ?? null),
      shippingPhone: channel === 'WALK_IN' ? null : (customer?.phone ?? null),
      shippingAddress: channel === 'WALK_IN' ? null : (customers.find((c) => c.id === customer?.id)?.address ?? null),
      carrier: channel === 'WALK_IN' || status === 'PENDING' || status === 'PAID' ? null : pick(CARRIERS),
      trackingNo:
        channel === 'WALK_IN' || status === 'PENDING' || status === 'PAID'
          ? null
          : `TH${between(10000000, 99999999)}${between(10, 99)}`,
      note: null,
      source: day > 30 ? 'IMPORT' : 'MANUAL',
      items: lines.map((l) => ({ ...l, id: ++itemId })),
    })
  }
}
orders.reverse() // newest first
