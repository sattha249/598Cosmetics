/** Business rules from the design doc (§8), in one place. */
import type { OrderStatus, ProductType, SalesChannel } from '../contract.js'

/** Orders that count as revenue in reports */
export const REVENUE_STATUSES: OrderStatus[] = ['PAID', 'SHIPPED', 'COMPLETED']
/** Non-bag products at or below this quantity are "low stock" */
export const LOW_STOCK_THRESHOLD = 2
/** Cosmetics expiring within this many days are flagged */
export const EXPIRY_WARNING_DAYS = 60
export const MAX_PRODUCT_IMAGES = 10
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export const SKU_PREFIX: Record<ProductType, string> = { BAG: 'BAG', COSMETIC: 'COS', OTHER: 'OTH' }

// Labels used inside report breakdowns. Same text as frontend/src/lib/constants.ts.
export const PRODUCT_TYPE_LABEL: Record<ProductType, string> = {
  BAG: 'กระเป๋า',
  COSMETIC: 'เครื่องสำอาง',
  OTHER: 'อื่น ๆ',
}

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
