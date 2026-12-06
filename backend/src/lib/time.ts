/**
 * Dates for reports. The shop runs on Asia/Bangkok time, which is UTC+7 all
 * year (no daylight saving), so a fixed offset is exact. Everything here works
 * the same whatever time zone the server itself is in.
 */
import type { DateRange, Granularity, RangePreset } from '../contract.js'

const OFFSET_MS = 7 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

export interface Range {
  from: Date // inclusive
  to: Date // exclusive
}

/** Calendar year / month (0-based) / day of an instant, in Bangkok */
export function bangkokParts(at: Date) {
  const t = new Date(at.getTime() + OFFSET_MS)
  return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate() }
}

/** The instant of 00:00 in Bangkok on that date. Month and day may overflow, as with Date.UTC. */
export const bangkokMidnight = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d) - OFFSET_MS)

/** YYYY-MM-DD in Bangkok */
export const bangkokYmd = (at: Date) => new Date(at.getTime() + OFFSET_MS).toISOString().slice(0, 10)
/** YYYY-MM in Bangkok */
export const bangkokYm = (at: Date) => bangkokYmd(at).slice(0, 7)

/** Ranges end at the end of today; '7d' is today and the 6 days before it. */
export function rangeFromPreset(preset: RangePreset, now = new Date()): Range {
  const { y, m, d } = bangkokParts(now)
  const to = bangkokMidnight(y, m, d + 1)
  switch (preset) {
    case '7d':
      return { from: bangkokMidnight(y, m, d + 1 - 7), to }
    case '30d':
      return { from: bangkokMidnight(y, m, d + 1 - 30), to }
    case '90d':
      return { from: bangkokMidnight(y, m, d + 1 - 90), to }
    case '12m':
      // this month and the 11 before it: 12 monthly buckets
      return { from: bangkokMidnight(y, m - 11, 1), to }
    case 'ytd':
      return { from: bangkokMidnight(y, 0, 1), to }
  }
}

/** The period of the same length just before */
export function previousRange({ from, to }: Range): Range {
  const span = to.getTime() - from.getTime()
  return { from: new Date(from.getTime() - span), to: new Date(from) }
}

export const granularityFor = (preset: RangePreset): Granularity =>
  preset === '12m' || preset === 'ytd' ? 'month' : 'day'

/** Start of every day or month bucket in the range, in order */
export function bucketStarts({ from, to }: Range, g: Granularity): Date[] {
  const out: Date[] = []
  if (g === 'day') {
    for (let t = from.getTime(); t < to.getTime(); t += DAY_MS) out.push(new Date(t))
    return out
  }
  const { y, m } = bangkokParts(from)
  for (let i = 0; ; i++) {
    const start = bangkokMidnight(y, m + i, 1)
    if (start >= to) break
    out.push(start < from ? from : start)
  }
  return out
}

export const bucketKey = (at: Date, g: Granularity) => (g === 'day' ? bangkokYmd(at) : bangkokYm(at))

export const rangeDto = (r: Range): DateRange => ({ from: r.from.toISOString(), to: r.to.toISOString() })

/** A Postgres DATE column comes back as UTC midnight; turn it into 'YYYY-MM-DD' */
export const dateOnly = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null)
/** 'YYYY-MM-DD' → the Date Prisma expects for a DATE column */
export const parseDateOnly = (s: string | null) => (s ? new Date(`${s}T00:00:00.000Z`) : null)

/** Today's date in Bangkok plus `days`, as the Date Prisma expects for a DATE column */
export function bangkokDateFromToday(days: number, now = new Date()) {
  const { y, m, d } = bangkokParts(now)
  return new Date(Date.UTC(y, m, d + days))
}
