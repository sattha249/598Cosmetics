const TZ = 'Asia/Bangkok'

const thb = new Intl.NumberFormat('th-TH', {
  style: 'currency',
  currency: 'THB',
  maximumFractionDigits: 0,
})
const thbExact = new Intl.NumberFormat('th-TH', {
  style: 'currency',
  currency: 'THB',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const num = new Intl.NumberFormat('th-TH')
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

/** ฿12,500 */
export const money = (n: number) => thb.format(n)
/** ฿12,500.00 */
export const moneyExact = (n: number) => thbExact.format(n)
/** 12,500 */
export const number = (n: number) => num.format(n)
/** 12.5K — for axis ticks */
export const compactNumber = (n: number) => compact.format(n)
/** ฿1.28M — for tight spaces */
export const compactMoney = (n: number) => `฿${compact.format(n)}`

export const percent = (ratio: number, digits = 0) =>
  `${(ratio * 100).toLocaleString('th-TH', { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`

/** 5 ธ.ค. 2569 */
export const date = (iso: string) =>
  new Intl.DateTimeFormat('th-TH', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(iso),
  )

/** 5 ธ.ค. 2569 14:05 */
export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat('th-TH', {
    timeZone: TZ,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))

/** วันศุกร์ที่ 5 ธันวาคม 2569 */
export const longDate = (d: Date) =>
  new Intl.DateTimeFormat('th-TH', {
    timeZone: TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d)

/** 5 ธ.ค. */
export const dayMonth = (iso: string) =>
  new Intl.DateTimeFormat('th-TH', { timeZone: TZ, day: 'numeric', month: 'short' }).format(new Date(iso))

/** ธ.ค. 69 */
export const monthShort = (iso: string) =>
  new Intl.DateTimeFormat('th-TH', { timeZone: TZ, month: 'short', year: '2-digit' }).format(new Date(iso))

/** ธันวาคม 2569 */
export const monthLong = (iso: string) =>
  new Intl.DateTimeFormat('th-TH', { timeZone: TZ, month: 'long', year: 'numeric' }).format(new Date(iso))

/** Days from today (Bangkok) until a YYYY-MM-DD date; negative = past */
export function daysUntil(ymd: string, now = new Date()): number {
  const today = bangkokYmd(now)
  const a = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10))
  const b = Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10))
  return Math.round((b - a) / 86_400_000)
}

/** YYYY-MM-DD in Asia/Bangkok */
export function bangkokYmd(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

/** YYYY-MM in Asia/Bangkok */
export const bangkokYm = (d: Date) => bangkokYmd(d).slice(0, 7)

/** First letter for an avatar — skips Thai leading vowels (เ แ โ ใ ไ) */
export const firstLetter = (name: string) => name.trim().replace(/^[เแโใไ]/, '').slice(0, 1) || name.slice(0, 1)

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
