/**
 * Report periods. The figures themselves are computed by the API
 * (backend/src/lib/analytics.ts); this file only names the presets.
 */
import type { RangePreset } from './types'

export type { DateRange, Granularity, RangePreset, SeriesPoint, Share, Summary, TopProduct } from './types'

export const RANGE_LABEL: Record<RangePreset, string> = {
  '7d': '7 วัน',
  '30d': '30 วัน',
  '90d': '90 วัน',
  '12m': '12 เดือน',
  ytd: 'ปีนี้',
}
