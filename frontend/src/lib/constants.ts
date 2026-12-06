import type {
  BagCondition,
  BagIncludedItem,
  OrderStatus,
  PaymentMethod,
  ProductStatus,
  ProductType,
  SalesChannel,
} from './types'

export const PRODUCT_TYPE_LABEL: Record<ProductType, string> = {
  BAG: 'กระเป๋า',
  COSMETIC: 'เครื่องสำอาง',
  OTHER: 'อื่น ๆ',
}

/** Fixed series slot per product type — color follows the entity, never its rank. */
export const PRODUCT_TYPE_SERIES: Record<ProductType, string> = {
  BAG: 'var(--color-series-1)',
  COSMETIC: 'var(--color-series-2)',
  OTHER: 'var(--color-series-3)',
}

export const PRODUCT_TYPES: ProductType[] = ['BAG', 'COSMETIC', 'OTHER']

export const PRODUCT_STATUS_LABEL: Record<ProductStatus, string> = {
  ACTIVE: 'พร้อมขาย',
  INACTIVE: 'พักขาย',
}

export const BAG_CONDITION_LABEL: Record<BagCondition, string> = {
  N: 'ใหม่ ไม่เคยใช้',
  S: 'สภาพเหมือนใหม่',
  A: 'สภาพดีมาก',
  AB: 'มีร่องรอยเล็กน้อย',
  B: 'มีร่องรอยชัดเจน',
  C: 'ร่องรอยมาก / มีตำหนิ',
}
export const BAG_CONDITIONS: BagCondition[] = ['N', 'S', 'A', 'AB', 'B', 'C']

export const BAG_INCLUDED_ITEM_LABEL: Record<BagIncludedItem, string> = {
  BOX: 'กล่อง',
  DUST_BAG: 'ถุงผ้า',
  RECEIPT: 'ใบเสร็จ',
  AUTH_CARD: 'การ์ด',
  STRAP: 'สายสะพาย',
  LOCK_KEY: 'กุญแจ',
  CERTIFICATE: 'ใบตรวจแท้',
  OTHER: 'อื่น ๆ',
}
export const BAG_INCLUDED_ITEMS = Object.keys(BAG_INCLUDED_ITEM_LABEL) as BagIncludedItem[]

export const CHANNEL_LABEL: Record<SalesChannel, string> = {
  INSTAGRAM: 'Instagram',
  FACEBOOK: 'Facebook',
  LINE: 'LINE',
  TIKTOK: 'TikTok',
  SHOPEE: 'Shopee',
  LAZADA: 'Lazada',
  WALK_IN: 'หน้าร้าน',
  OTHER: 'อื่น ๆ',
}
export const CHANNELS = Object.keys(CHANNEL_LABEL) as SalesChannel[]

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'รอชำระ',
  PAID: 'ชำระแล้ว',
  SHIPPED: 'จัดส่งแล้ว',
  COMPLETED: 'สำเร็จ',
  CANCELLED: 'ยกเลิก',
}
export const ORDER_STATUSES = Object.keys(ORDER_STATUS_LABEL) as OrderStatus[]

/** Orders that count as revenue in reports */
export const REVENUE_STATUSES: OrderStatus[] = ['PAID', 'SHIPPED', 'COMPLETED']

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  BANK_TRANSFER: 'โอนผ่านธนาคาร',
  PROMPTPAY: 'พร้อมเพย์',
  CREDIT_CARD: 'บัตรเครดิต',
  COD: 'เก็บเงินปลายทาง',
  CASH: 'เงินสด',
  OTHER: 'อื่น ๆ',
}

export const LOW_STOCK_THRESHOLD = 2
export const EXPIRY_WARNING_DAYS = 60
export const MAX_PRODUCT_IMAGES = 10
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
