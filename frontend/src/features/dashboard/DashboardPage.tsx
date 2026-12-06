import { ArrowRightIcon, HourglassMediumIcon, PackageIcon } from '@phosphor-icons/react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import {
  ChartFrame,
  DataTable,
  Delta,
  RankedBars,
  SegmentedBar,
  StatTile,
  TrendChart,
} from '@/components/charts/charts'
import { PageHeader } from '@/components/layout/PageHeader'
import { OrderStatusBadge } from '@/components/product/badges'
import { ProductThumb } from '@/components/product/ProductThumb'
import { Card, CardHeader, Segmented, Skeleton } from '@/components/ui/primitives'
import { RANGE_LABEL, type RangePreset } from '@/lib/analytics'
import { getDashboard, type Dashboard } from '@/lib/api'
import { CHANNEL_LABEL, PRODUCT_TYPE_SERIES } from '@/lib/constants'
import { date, dateTime, dayMonth, daysUntil, longDate, money, monthLong, monthShort, number, percent } from '@/lib/format'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'

const PRESETS: RangePreset[] = ['7d', '30d', '90d', '12m']

export function DashboardPage() {
  const { user } = useAuth()
  const [preset, setPreset] = useState<RangePreset>('30d')
  const [today] = useState(() => new Date())
  const { data, isPending, isPlaceholderData } = useQuery({
    queryKey: ['dashboard', preset],
    queryFn: () => getDashboard(preset),
    placeholderData: keepPreviousData,
  })

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={longDate(today)}
        title={`สวัสดี ${user?.name ?? ''}`}
        description="ภาพรวมยอดขายและสต็อกของร้าน"
        actions={
          <Segmented
            ariaLabel="ช่วงเวลา"
            value={preset}
            onChange={setPreset}
            options={PRESETS.map((p) => ({ value: p, label: RANGE_LABEL[p] }))}
          />
        }
      />
      {isPending || !data ? <DashboardSkeleton /> : <DashboardBody data={data} preset={preset} pending={isPlaceholderData} />}
    </div>
  )
}

function DashboardBody({ data, preset, pending }: { data: Dashboard; preset: RangePreset; pending: boolean }) {
  const monthly = data.granularity === 'month'
  const trend = data.series.map((p) => ({ key: p.key, x: p.iso, value: p.revenue }))
  const fmtX = monthly ? monthShort : dayMonth
  const fmtTip = monthly ? monthLong : date

  return (
    <div className={cn('grid grid-cols-1 gap-4 transition-opacity lg:grid-cols-12 lg:gap-5', pending && 'opacity-60')}>
      {/* Hero: revenue */}
      <ChartFrame
        className="lg:col-span-8"
        title={`ยอดขาย ${RANGE_LABEL[preset]}ล่าสุด`}
        description="นับเฉพาะออเดอร์ที่ชำระแล้ว จัดส่งแล้ว และสำเร็จ"
        headline={
          <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
            <p className="text-[44px] font-semibold leading-none tracking-[-0.02em] text-ink sm:text-[52px]">
              {money(data.summary.revenue)}
            </p>
            <div className="pb-1.5">
              <Delta value={data.deltas.revenue} suffix="เทียบช่วงก่อนหน้า" />
            </div>
          </div>
        }
        table={
          <DataTable
            columns={[
              { key: 'x', label: monthly ? 'เดือน' : 'วันที่' },
              { key: 'orders', label: 'ออเดอร์', align: 'right' },
              { key: 'revenue', label: 'ยอดขาย', align: 'right' },
            ]}
            rows={data.series.map((p) => ({ x: fmtTip(p.iso), orders: number(p.orders), revenue: money(p.revenue) }))}
          />
        }
      >
        <TrendChart data={trend} formatX={fmtX} formatTooltipX={fmtTip} seriesName="ยอดขาย" height={250} />
      </ChartFrame>

      {/* KPI tiles */}
      <Card className="grid grid-cols-2 lg:col-span-4">
        {[
          <StatTile
            key="orders"
            label="จำนวนออเดอร์"
            value={number(data.summary.orderCount)}
            delta={<Delta value={data.deltas.orderCount} />}
          />,
          <StatTile
            key="avg"
            label="เฉลี่ยต่อออเดอร์"
            value={money(data.summary.avgOrder)}
            delta={<Delta value={data.deltas.avgOrder} />}
          />,
          <StatTile
            key="gp"
            label="กำไรขั้นต้น"
            value={money(data.summary.grossProfit)}
            hint={`จาก ${percent(data.summary.costCoverage)} ของยอดขาย`}
          />,
          <StatTile
            key="stock"
            label="มูลค่าสต็อก (ทุน)"
            value={money(data.stock.stockValue)}
            hint={`${number(data.stock.forSale)} รายการพร้อมขาย`}
          />,
        ].map((tile, i) => (
          <div
            key={i}
            className={cn(
              'flex flex-col justify-center p-5 sm:p-6',
              i % 2 === 0 && 'border-r border-line',
              i < 2 && 'border-b border-line',
            )}
          >
            {tile}
          </div>
        ))}
      </Card>

      {/* Category split */}
      <Card className="lg:col-span-4">
        <CardHeader title="ยอดขายตามหมวด" description="ไม่รวมค่าส่ง" />
        <div className="px-5 pb-4 pt-5 sm:px-6">
          <SegmentedBar
            parts={data.byType.map((t) => ({ ...t, color: PRODUCT_TYPE_SERIES[t.key] }))}
          />
        </div>
      </Card>

      {/* Channels */}
      <Card className="lg:col-span-4">
        <CardHeader title="ช่องทางการขาย" description="เรียงจากยอดขายสูงสุด" />
        <div className="px-5 pb-6 pt-5 sm:px-6">
          <RankedBars
            rows={data.byChannel.slice(0, 6).map((c) => ({ ...c, label: CHANNEL_LABEL[c.key] }))}
          />
        </div>
      </Card>

      {/* Attention */}
      <Card className="lg:col-span-4">
        <CardHeader
          title="ต้องดูแล"
          description="สินค้าใกล้หมดอายุและใกล้หมดสต็อก"
          action={
            <span className="tabular grid h-6 min-w-6 place-items-center rounded-full bg-accent-soft px-2 text-xs font-semibold text-accent-strong">
              {data.expiring.length + data.lowStock.length}
            </span>
          }
        />
        <ul className="mt-3 divide-y divide-line px-2 pb-2">
          {data.expiring.slice(0, 3).map((p) => {
            const d = daysUntil(p.cosmetic!.expiresAt!)
            return (
              <AttentionRow
                key={`e${p.id}`}
                to={`/products/${p.id}`}
                product={p}
                icon={<HourglassMediumIcon size={14} weight="bold" />}
                tone={d <= 30 ? 'bad' : 'warn'}
                text={d < 0 ? `หมดอายุแล้ว ${-d} วัน` : `หมดอายุใน ${d} วัน`}
              />
            )
          })}
          {data.lowStock.slice(0, 3).map((p) => (
            <AttentionRow
              key={`s${p.id}`}
              to={`/products/${p.id}`}
              product={p}
              icon={<PackageIcon size={14} weight="bold" />}
              tone="warn"
              text={p.quantity === 0 ? 'สินค้าหมด' : `เหลือ ${p.quantity} ชิ้น`}
            />
          ))}
          {data.expiring.length + data.lowStock.length === 0 && (
            <li className="px-4 py-8 text-center text-sm text-ink-3">ไม่มีรายการที่ต้องดูแล</li>
          )}
        </ul>
      </Card>

      {/* Recent orders */}
      <Card className="lg:col-span-7">
        <CardHeader
          title="ออเดอร์ล่าสุด"
          action={
            <Link to="/sales" className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-2 hover:text-ink">
              ดูทั้งหมด <ArrowRightIcon size={13} weight="bold" />
            </Link>
          }
        />
        <ul className="mt-2 divide-y divide-line px-2 pb-2">
          {data.recentOrders.map((o) => {
            const first = o.items[0]!
            return (
              <li key={o.id}>
                <Link
                  to={`/sales?order=${o.id}`}
                  className="flex items-center gap-3.5 rounded-xl px-3 py-3 transition-colors hover:bg-sunken/60"
                >
                  <ProductThumb
                    url={first.imageUrl}
                    name={first.productName}
                    brand={first.brandName}
                    type={first.productType}
                    size="xs"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">
                      {o.customer?.name ?? 'ลูกค้าทั่วไป'}
                      <span className="ml-2 font-mono text-xs font-normal text-ink-3">{o.orderNo}</span>
                    </p>
                    <p className="truncate text-xs text-ink-3">
                      {first.productName}
                      {o.items.length > 1 && ` และอีก ${o.items.length - 1} รายการ`} · {CHANNEL_LABEL[o.channel]} ·{' '}
                      {dateTime(o.orderedAt)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="tabular text-sm font-semibold text-ink">{money(o.total)}</span>
                    <OrderStatusBadge status={o.status} />
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </Card>

      {/* Top products */}
      <Card className="lg:col-span-5">
        <CardHeader
          title="สินค้าขายดี"
          description={`${RANGE_LABEL[preset]}ล่าสุด`}
          action={
            <Link to="/reports" className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-2 hover:text-ink">
              รายงาน <ArrowRightIcon size={13} weight="bold" />
            </Link>
          }
        />
        <ol className="mt-2 px-2 pb-2">
          {data.topProducts.slice(0, 5).map((p, i) => (
            <li key={p.key} className="flex items-center gap-3.5 rounded-xl px-3 py-2.5">
              <span className="w-4 text-center font-display text-sm text-ink-3">{i + 1}</span>
              <ProductThumb name={p.name} brand={p.brandName} type={p.type} size="xs" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{p.name}</p>
                <p className="truncate text-xs text-ink-3">
                  {p.brandName ?? '—'} · {number(p.quantity)} ชิ้น
                </p>
              </div>
              <span className="tabular text-sm font-medium text-ink">{money(p.revenue)}</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  )
}

function AttentionRow({
  to,
  product,
  icon,
  tone,
  text,
}: {
  to: string
  product: Dashboard['lowStock'][number]
  icon: React.ReactNode
  tone: 'warn' | 'bad'
  text: string
}) {
  return (
    <li>
      <Link to={to} className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-sunken/60">
        <ProductThumb
          url={product.images[0]?.url}
          name={product.name}
          brand={product.brand?.name}
          type={product.type}
          size="xs"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-medium text-ink">{product.name}</p>
          <p
            className={cn(
              'mt-0.5 inline-flex items-center gap-1 text-xs font-medium',
              tone === 'bad' ? 'text-bad' : 'text-warn',
            )}
          >
            {icon}
            {text}
          </p>
        </div>
      </Link>
    </li>
  )
}

function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
      <Skeleton className="h-[400px] rounded-2xl lg:col-span-8" />
      <Skeleton className="h-[400px] rounded-2xl lg:col-span-4" />
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-72 rounded-2xl lg:col-span-4" />
      ))}
    </div>
  )
}
