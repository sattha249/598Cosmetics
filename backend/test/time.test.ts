import { describe, expect, it } from 'vitest'
import {
  bangkokDateFromToday,
  bangkokYmd,
  bucketKey,
  bucketStarts,
  previousRange,
  rangeFromPreset,
} from '../src/lib/time.js'

// 03:00 on 7 Dec 2026 in Bangkok, still 6 Dec in UTC: the day boundary that matters
const NOW = new Date('2026-12-06T20:00:00.000Z')
const iso = (r: { from: Date; to: Date }) => ({ from: r.from.toISOString(), to: r.to.toISOString() })

describe('Bangkok report ranges', () => {
  it('uses the Bangkok calendar date, not the UTC one', () => {
    expect(bangkokYmd(NOW)).toBe('2026-12-07')
  })

  it('7d = today and the 6 days before, ending at Bangkok midnight', () => {
    expect(iso(rangeFromPreset('7d', NOW))).toEqual({
      from: '2026-11-30T17:00:00.000Z', // 1 Dec 00:00 Bangkok
      to: '2026-12-07T17:00:00.000Z', // 8 Dec 00:00 Bangkok
    })
  })

  it('30d and 90d count back whole days', () => {
    expect(rangeFromPreset('30d', NOW).from.toISOString()).toBe('2026-11-07T17:00:00.000Z')
    expect(rangeFromPreset('90d', NOW).from.toISOString()).toBe('2026-09-08T17:00:00.000Z')
  })

  it('12m starts on the 1st of the month 11 months back and gives 12 monthly buckets', () => {
    const r = rangeFromPreset('12m', NOW)
    expect(r.from.toISOString()).toBe('2025-12-31T17:00:00.000Z') // 1 Jan 2026 Bangkok
    const keys = bucketStarts(r, 'month').map((d) => bucketKey(d, 'month'))
    expect(keys).toHaveLength(12)
    expect(keys[0]).toBe('2026-01')
    expect(keys[11]).toBe('2026-12')
  })

  it('ytd starts on 1 January in Bangkok', () => {
    expect(rangeFromPreset('ytd', new Date('2026-12-31T17:30:00.000Z')).from.toISOString()).toBe(
      '2026-12-31T17:00:00.000Z', // already 1 Jan 2027 in Bangkok
    )
  })

  it('previous range has the same length and ends where the range starts', () => {
    const r = rangeFromPreset('30d', NOW)
    const p = previousRange(r)
    expect(p.to).toEqual(r.from)
    expect(r.from.getTime() - p.from.getTime()).toBe(30 * 86_400_000)
  })

  it('daily buckets are consecutive Bangkok dates', () => {
    const keys = bucketStarts(rangeFromPreset('7d', NOW), 'day').map((d) => bucketKey(d, 'day'))
    expect(keys).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'])
  })

  it('date-only offsets start from today in Bangkok', () => {
    expect(bangkokDateFromToday(60, NOW).toISOString()).toBe('2027-02-05T00:00:00.000Z')
  })
})
