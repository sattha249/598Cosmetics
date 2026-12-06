import { InfoIcon } from '@phosphor-icons/react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  ChartFrame,
  DataTable,
  Delta,
  Legend,
  RankedBars,
  StackedColumns,
  StatTile,
} from '@/components/charts/charts'
import { PageHeader } from '@/components/layout/PageHeader'
import { TypeLabel } from '@/components/product/badges'
import { ProductThumb } from '@/components/product/ProductThumb'
import { Card, CardHeader, Segmented, Skeleton } from '@/components/ui/primitives'
import { RANGE_LABEL, type RangePreset } from '@/lib/analytics'
import { getReport, type Report } from '@/lib/api'
import { PRODUCT_TYPE_LABEL, PRODUCT_TYPE_SERIES, PRODUCT_TYPES } from '@/lib/constants'
import { date, dayMonth, money, monthLong, monthShort, number, percent } from '@/lib/format'
import { cn } from '@/lib/utils'

const PRESETS: RangePreset[] = ['30d', '90d', '12m', 'ytd']

export function ReportsPage() {
  const [preset, setPreset] = useState<RangePreset>('12m')
  const { data, isPending, isPlaceholderData } = useQuery({
    queryKey: ['report', preset],
    queryFn: () => getReport(preset),
    placeholderData: keepPreviousData,
  })

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="รายงาน"
        title="รายงานการขาย"
        description={data ? `${date(data.range.from.toISOString())} – ${date(new Date(data.range.to.getTime() - 1).toISOString())}` : ' '}
        actions={
          <Segmented
            ariaLabel="ช่วงเวลา"
            value={preset}
            onChange={setPreset}
            options={PRESETS.map((p) => ({ value: p, label: RANGE_LABEL[p] }))}
          />
        }
      />
      {isPending || !data ? (
        <div className="grid gap-5">
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : (
        <ReportBody data={data} pending={isPlaceholderData} />
      )}
    </div>
  )
}

function ReportBody({ data, pending }: { data: Report; pending: boolean }) {
  const monthly = data.granularity === 'month'
  const fmtX = monthly ? monthShort : dayMonth
  const fmtTip = monthly ? monthLong : date
  const series = PRODUCT_TYPES.map((t) => ({ key: t, label: PRODUCT_TYPE_LABEL[t], color: PRODUCT_TYPE_SERIES[t] }))
  const columns = data.series.map((p) => ({ x: p.iso, ...p.byType }))
  const { summary, deltas } = data

  return (
    <div className={cn('grid grid-cols-1 gap-4 transition-opacity lg:grid-cols-12 lg:gap-5', pending && 'opacity-60')}>
      <Card className="grid grid-cols-2 lg:col-span-12 lg:grid-cols-4">
        {[
          <StatTile key="r" label="ยอดขาย" value={money(summary.revenue)} delta={<Delta value={deltas.revenue} suffix="เทียบช่วงก่อนหน้า" />} />,
          <StatTile key="o" label="จำนวนออเดอร์" value={number(summary.orderCount)} delta={<Delta value={deltas.orderCount} />} hint={`${number(summary.itemsSold)} ชิ้น`} />,
          <StatTile key="a" label="เฉลี่ยต่อออเดอร์" value={money(summary.avgOrder)} delta={<Delta value={deltas.avgOrder} />} />,
          <StatTile
            key="g"
            label="กำไรขั้นต้น"
            value={money(summary.grossProfit)}
            delta={<Delta value={deltas.grossProfit} />}
            hint={`คิดจาก ${percent(summary.costCoverage)} ของยอดขายที่มีต้นทุน`}
          />,
        ].map((tile, i) => (
          <div
            key={i}
            className={cn(
              'p-5 sm:p-6',
              'border-line max-lg:[&:nth-child(odd)]:border-r max-lg:[&:nth-child(-n+2)]:border-b lg:[&:not(:last-child)]:border-r',
            )}
          >
            {tile}
          </div>
        ))}
      </Card>

      <ChartFrame
        className="lg:col-span-12"
        title={monthly ? 'ยอดขายรายเดือน แยกตามหมวด' : 'ยอดขายรายวัน แยกตามหมวด'}
        description="ไม่รวมค่าส่ง · ชี้ที่แท่งเพื่อดูยอดแต่ละหมวด"
        legend={<Legend items={series.map((s) => ({ label: s.label, color: s.color }))} />}
        table={
          <DataTable
            columns={[
              { key: 'x', label: monthly ? 'เดือน' : 'วันที่' },
              ...series.map((s) => ({ key: s.key, label: s.label, align: 'right' as const })),
              { key: 'total', label: 'รวม', align: 'right' },
            ]}
            rows={data.series.map((p) => ({
              x: fmtTip(p.iso),
              BAG: money(p.byType.BAG),
              COSMETIC: money(p.byType.COSMETIC),
              OTHER: money(p.byType.OTHER),
              total: money(p.byType.BAG + p.byType.COSMETIC + p.byType.OTHER),
            }))}
          />
        }
      >
        <StackedColumns data={columns} series={series} formatX={fmtX} formatTooltipX={fmtTip} height={300} />
      </ChartFrame>

      <Card className="lg:col-span-6">
        <CardHeader title="ยอดขายตามแบรนด์" description="8 อันดับแรก ที่เหลือรวมเป็นแบรนด์อื่น" />
        <div className="px-5 pb-6 pt-5 sm:px-6">
          <RankedBars rows={data.byBrand} />
        </div>
      </Card>

      <Card className="lg:col-span-6">
        <CardHeader title="ยอดขายตามช่องทาง" />
        <div className="px-5 pb-6 pt-5 sm:px-6">
          <RankedBars rows={data.byChannel} />
        </div>
      </Card>

      <Card className="overflow-hidden lg:col-span-12">
        <CardHeader title="สินค้าขายดี" description="10 อันดับแรกตามยอดขาย" />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-y border-line bg-canvas/60 text-left text-xs text-ink-3">
                <th className="w-12 py-2.5 pl-5 pr-2 font-medium sm:pl-6">#</th>
                <th className="px-3 py-2.5 font-medium">สินค้า</th>
                <th className="px-3 py-2.5 font-medium">หมวด</th>
                <th className="px-3 py-2.5 text-right font-medium">จำนวน</th>
                <th className="px-3 py-2.5 text-right font-medium">ยอดขาย</th>
                <th className="py-2.5 pl-3 pr-5 text-right font-medium sm:pr-6">สัดส่วน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.topProducts.map((p, i) => {
                const lineTotal = data.byType.reduce((s, t) => s + t.value, 0)
                return (
                  <tr key={p.key}>
                    <td className="py-3 pl-5 pr-2 font-display text-ink-3 sm:pl-6">{i + 1}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-3">
                        <ProductThumb name={p.name} brand={p.brandName} type={p.type} size="xs" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">{p.name}</p>
                          <p className="truncate text-xs text-ink-3">{p.brandName ?? '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <TypeLabel type={p.type} />
                    </td>
                    <td className="tabular px-3 py-3 text-right text-ink-2">{number(p.quantity)}</td>
                    <td className="tabular px-3 py-3 text-right font-medium text-ink">{money(p.revenue)}</td>
                    <td className="tabular py-3 pl-3 pr-5 text-right text-ink-3 sm:pr-6">
                      {percent(lineTotal ? p.revenue / lineTotal : 0, 1)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <p className="flex items-start gap-2 text-[13px] text-ink-3 lg:col-span-12">
        <InfoIcon size={16} className="mt-0.5 shrink-0" />
        ยอดขายรวมนับเฉพาะออเดอร์ที่ชำระแล้ว จัดส่งแล้ว และสำเร็จ (รวมค่าส่ง) · ยอดแยกตามหมวด แบรนด์ และช่องทาง ไม่รวมค่าส่ง
        · กำไรขั้นต้นคิดเฉพาะสินค้าที่มีราคาทุน
      </p>
    </div>
  )
}
