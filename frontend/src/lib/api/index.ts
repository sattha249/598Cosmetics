/**
 * Data access layer: one function per API endpoint. Every screen goes
 * through these. Request and response types come from the shared contract
 * (backend/src/contract.ts).
 *
 * In development the Vite dev server proxies /api and /uploads to the
 * backend (see vite.config.ts). In production set VITE_API_URL to the API's
 * origin, e.g. https://api.example.com
 */
import type {
  ApiErrorBody,
  Brand,
  CustomerSummary,
  Dashboard,
  LoginResponse,
  Order,
  OrderList,
  OrderListQuery,
  Product,
  ProductCounts,
  ProductInput,
  ProductListQuery,
  ProductType,
  RangePreset,
  Report,
  SkuSuggestion,
  UploadedImage,
} from '@/lib/types'

export type { Dashboard, Report, SessionUser } from '@/lib/types'
export type ProductFilters = ProductListQuery

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
export const TOKEN_KEY = '598.token'

/** Error from the API, with the Thai message to show the user */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields?: Record<string, string>

  constructor(status: number, body: Partial<ApiErrorBody> | null) {
    super(body?.error?.message ?? (status === 0 ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง' : 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง'))
    this.status = status
    this.code = body?.error?.code ?? 'INTERNAL'
    this.fields = body?.error?.fields
  }
}

let onUnauthorized: (() => void) | null = null
/** Called when a signed-in request comes back 401 (expired or revoked session) */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn
}

type Query = Record<string, string | number | undefined>

async function request<T>(method: string, path: string, opts: { query?: Query; json?: unknown; form?: FormData } = {}): Promise<T> {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined && v !== '') qs.set(k, String(v))
  const url = `${API_URL}${path}${qs.size ? `?${qs}` : ''}`

  const headers: Record<string, string> = { Accept: 'application/json' }
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) headers.Authorization = `Bearer ${token}`
  let body: BodyInit | undefined
  if (opts.form) body = opts.form
  else if (opts.json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(opts.json)
  }

  let res: Response
  try {
    res = await fetch(url, { method, headers, body })
  } catch {
    throw new ApiError(0, null)
  }
  if (res.status === 204) return undefined as T
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized?.()
    throw new ApiError(res.status, data as Partial<ApiErrorBody> | null)
  }
  return data as T
}

// ------------------------------------------------------------------ auth
export const login = (email: string, password: string) =>
  request<LoginResponse>('POST', '/api/auth/login', { json: { email, password } })

// ------------------------------------------------------------------ products
export const listProducts = (f: ProductFilters = {}) =>
  request<Product[]>('GET', '/api/products', { query: { search: f.search?.trim(), type: f.type, status: f.status } })

export const productCounts = () => request<ProductCounts>('GET', '/api/products/counts')

export const getProduct = (id: number) => request<Product>('GET', `/api/products/${id}`)

export const listBrands = () => request<Brand[]>('GET', '/api/brands')

export const suggestSku = async (type: ProductType) =>
  (await request<SkuSuggestion>('GET', '/api/products/suggest-sku', { query: { type } })).sku

export const createProduct = (input: ProductInput) => request<Product>('POST', '/api/products', { json: input })

export const updateProduct = (id: number, input: ProductInput) =>
  request<Product>('PUT', `/api/products/${id}`, { json: input })

/** Soft delete: past sales keep their snapshot of the product */
export const deleteProduct = (id: number) => request<void>('DELETE', `/api/products/${id}`)

export function uploadImage(file: File) {
  const form = new FormData()
  form.append('file', file)
  return request<UploadedImage>('POST', '/api/uploads/images', { form })
}

// ------------------------------------------------------------------ orders (read-only)
export type OrderFilters = OrderListQuery

export const listOrders = (f: OrderFilters) =>
  request<OrderList>('GET', '/api/orders', {
    query: { range: f.range, search: f.search?.trim(), channel: f.channel, status: f.status, limit: f.limit, offset: f.offset },
  })

export const getOrder = (id: number) => request<Order>('GET', `/api/orders/${id}`)

// ------------------------------------------------------------------ customers
export const listCustomers = (search?: string) =>
  request<CustomerSummary[]>('GET', '/api/customers', { query: { search: search?.trim() } })

export const getCustomerOrders = (customerId: number) => request<Order[]>('GET', `/api/customers/${customerId}/orders`)

// ------------------------------------------------------------------ reports
export const getReport = (range: RangePreset) => request<Report>('GET', '/api/reports', { query: { range } })

export const getDashboard = (range: RangePreset) => request<Dashboard>('GET', '/api/dashboard', { query: { range } })
