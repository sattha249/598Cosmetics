import { MagnifyingGlassIcon, ReceiptIcon } from '@phosphor-icons/react'
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { useSearchParams } from 'react-router'
import { PageHeader } from '@/components/layout/PageHeader'
import { OrderStatusBadge } from '@/components/product/badges'
import { ProductThumb } from '@/components/product/ProductThumb'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/field'
import { Card, EmptyState, Segmented, Skeleton } from '@/components/ui/primitives'
import { RANGE_LABEL, type RangePreset } from '@/lib/analytics'
import { listOrders } from '@/lib/api'
import { CHANNEL_LABEL, CHANNELS, ORDER_STATUS_LABEL, ORDER_STATUSES } from '@/lib/constants'
import { date, dateTime, money, number } from '@/lib/format'
import type { Order, OrderStatus, SalesChannel } from '@/lib/types'
import { cn } from '@/lib/utils'
import { OrderSheet } from './OrderSheet'

const PRESETS: RangePreset[] = ['7d', '30d', '90d', '12m']
const PAGE = 40

export function SalesPage() {
  const [params, setParams] = useSearchParams()
  const [preset, setPreset] = useState<RangePreset>('30d')
  const [channel, setChannel] = useState<SalesChannel | 'ALL'>('ALL')
  const [status, setStatus] = useState<OrderStatus | 'ALL'>('ALL')
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)

  const openId = params.get('order') ? Number(params.get('order')) : null
  const setOpen = (id: number | null) => {
    const next = new URLSearchParams(params)
    if (id == null) next.delete('order')
    else next.set('order', String(id))
    setParams(next, { replace: true })
  }

  // Pages of 40 from the API; "แสดงเพิ่ม" fetches the next page. Totals cover every page.
  const { data, isPending, isPlaceholderData, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['orders', preset, channel, status, deferredSearch],
    queryFn: ({ pageParam }) =>
      listOrders({ range: preset, channel, status, search: deferredSearch, limit: PAGE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0)
      return loaded < last.total ? loaded : undefined
    },
    placeholderData: keepPreviousData,
  })
  const shown = data?.pages.flatMap((p) => p.items) ?? []
  const first = data?.pages[0]
  const total = first?.total ?? 0
  const summary = first?.summary ?? { revenue: 0, itemsSold: 0 }

  return (
    <div className="animate-fade-up">
      <PageHeader eyebrow="ข้อมูลการขาย" title="การขาย" description="รายการขายทั้งหมดของร้าน แตะแต่ละรายการเพื่อดูสินค้าในออเดอร์" />

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center">
        <Segmented
          ariaLabel="ช่วงเวลา"
          value={preset}
          onChange={setPreset}
          options={PRESETS.map((p) => ({ value: p, label: RANGE_LABEL[p] }))}
        />
        <div className="grid flex-1 grid-cols-2 gap-2 sm:flex xl:justify-end">
          <div className="relative col-span-2 sm:flex-1 xl:max-w-xs">
            <MagnifyingGlassIcon size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาออเดอร์"
              className="h-10 pl-10"
              aria-label="ค้นหาออเดอร์"
            />
          </div>
          <Select
            value={channel}
            onChange={(e) => setChannel(e.target.value as SalesChannel | 'ALL')}
            aria-label="ช่องทาง"
            className="sm:w-36 [&_select]:h-10"
          >
            <option value="ALL">ทุกช่องทาง</option>
            {CHANNELS.map((c) => (
              <option key={c} value={c}>
                {CHANNEL_LABEL[c]}
              </option>
            ))}
          </Select>
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value as OrderStatus | 'ALL')}
            aria-label="สถานะ"
            className="sm:w-36 [&_select]:h-10"
          >
            <option value="ALL">ทุกสถานะ</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ORDER_STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Summary of the current slice */}
      <Card className={cn('mb-4 grid grid-cols-3 divide-x divide-line transition-opacity', isPlaceholderData && 'opacity-60')}>
        {[
          ['ยอดขาย', money(summary.revenue)],
          ['ออเดอร์', number(total)],
          ['ชิ้นที่ขาย', number(summary.itemsSold)],
        ].map(([label, value]) => (
          <div key={label} className="px-4 py-4 sm:px-6">
            <p className="text-[12.5px] text-ink-3">{label}</p>
            <p className="mt-1 truncate text-lg font-semibold text-ink sm:text-xl">{value}</p>
          </div>
        ))}
      </Card>

      {isPending ? (
        <Card className="space-y-3 p-5">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </Card>
      ) : shown.length === 0 ? (
        <Card>
          <EmptyState icon={<ReceiptIcon size={22} />} title="ไม่พบออเดอร์" description="ลองเปลี่ยนช่วงเวลาหรือตัวกรอง" />
        </Card>
      ) : (
        <div className={cn('transition-opacity', isPlaceholderData && 'opacity-60')}>
          <Card className="hidden overflow-hidden md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-3">
                  <th className="py-3 pl-5 pr-3 font-medium">ออเดอร์</th>
                  <th className="px-3 py-3 font-medium">ลูกค้า</th>
                  <th className="px-3 py-3 font-medium">สินค้า</th>
                  <th className="px-3 py-3 font-medium">ช่องทาง</th>
                  <th className="px-3 py-3 text-right font-medium">ยอดรวม</th>
                  <th className="py-3 pl-3 pr-5 font-medium">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((o) => (
                  <tr key={o.id} onClick={() => setOpen(o.id)} className="cursor-pointer transition-colors hover:bg-canvas/70">
                    <td className="py-3 pl-5 pr-3">
                      <p className="font-mono text-[13px] text-ink">{o.orderNo}</p>
                      <p className="text-xs text-ink-3">{dateTime(o.orderedAt)}</p>
                    </td>
                    <td className="max-w-44 px-3 py-3">
                      <p className="truncate text-ink">{o.customer?.name ?? 'ลูกค้าทั่วไป'}</p>
                    </td>
                    <td className="max-w-72 px-3 py-3">
                      <ItemsSummary order={o} />
                    </td>
                    <td className="px-3 py-3 text-ink-2">{CHANNEL_LABEL[o.channel]}</td>
                    <td className="tabular px-3 py-3 text-right font-medium text-ink">{money(o.total)}</td>
                    <td className="py-3 pl-3 pr-5">
                      <OrderStatusBadge status={o.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <ul className="grid gap-2.5 md:hidden">
            {shown.map((o) => (
              <li key={o.id}>
                <button type="button" onClick={() => setOpen(o.id)} className="w-full text-left">
                  <Card className="p-4 transition-colors active:bg-canvas">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{o.customer?.name ?? 'ลูกค้าทั่วไป'}</p>
                        <p className="text-xs text-ink-3">
                          <span className="font-mono">{o.orderNo}</span> · {date(o.orderedAt)}
                        </p>
                      </div>
                      <OrderStatusBadge status={o.status} />
                    </div>
                    <div className="mt-3 flex items-end justify-between gap-3">
                      <ItemsSummary order={o} />
                      <p className="tabular shrink-0 text-[15px] font-semibold text-ink">{money(o.total)}</p>
                    </div>
                  </Card>
                </button>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex flex-col items-center gap-2">
            <p className="text-[13px] text-ink-3">
              แสดง {number(shown.length)} จาก {number(total)} ออเดอร์
            </p>
            {hasNextPage && (
              <Button variant="secondary" onClick={() => void fetchNextPage()} disabled={isFetchingNextPage}>
                {isFetchingNextPage ? 'กำลังโหลด…' : 'แสดงเพิ่ม'}
              </Button>
            )}
          </div>
        </div>
      )}

      <OrderSheet orderId={openId} onClose={() => setOpen(null)} />
    </div>
  )
}

function ItemsSummary({ order }: { order: Order }) {
  const first = order.items[0]!
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div className="flex shrink-0 -space-x-2">
        {order.items.slice(0, 3).map((it) => (
          <ProductThumb
            key={it.id}
            url={it.imageUrl}
            name={it.productName}
            brand={it.brandName}
            type={it.productType}
            size="xs"
            className="ring-2 ring-surface"
          />
        ))}
      </div>
      <p className="min-w-0 truncate text-[13px] text-ink-2">
        {first.productName}
        {order.items.length > 1 && <span className="text-ink-3"> +{order.items.length - 1}</span>}
      </p>
    </div>
  )
}
