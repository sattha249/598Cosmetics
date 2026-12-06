import type { Request } from 'express'
import { z } from 'zod'
import { notFound } from './errors.js'

// Thai messages for anything without a custom one
z.config(z.locales.th())

/** Route id param → positive integer, or 404 */
export function idParam(req: Request, name = 'id'): number {
  const raw = req.params[name]
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) throw notFound()
  const id = Number(raw)
  if (!Number.isSafeInteger(id) || id <= 0) throw notFound()
  return id
}

/** Optional free text: trimmed, '' and missing become null */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `ยาวได้ไม่เกิน ${max} ตัวอักษร`)
    .nullish()
    .transform((v) => (v ? v : null))

export const searchParam = z
  .string()
  .trim()
  .max(100)
  .optional()
  .transform((v) => v || undefined)

export const rangePreset = z.enum(['7d', '30d', '90d', '12m', 'ytd'])
