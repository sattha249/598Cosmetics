import { MagnifyingGlassIcon, UsersThreeIcon } from '@phosphor-icons/react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { OrderStatusBadge } from '@/components/product/badges'
import { Input } from '@/components/ui/field'
import { Sheet } from '@/components/ui/overlay'
import { Card, EmptyState, Skeleton } from '@/components/ui/primitives'
import { getCustomerOrders, listCustomers } from '@/lib/api'
import { date, firstLetter, money, number } from '@/lib/format'
import type { CustomerSummary } from '@/lib/types'
import { cn } from '@/lib/utils'

function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-full bg-sunken font-display text-sm text-ink-2',
        className,
      )}
      aria-hidden
    >
      {firstLetter(name)}
    </span>
  )
}

export function CustomersPage() {
  const [search, setSearch] = useState('')
  const deferred = useDeferredValue(search)
  const [open, setOpen] = useState<CustomerSummary | null>(null)
  const { data, isPending, isPlaceholderData } = useQuery({
    queryKey: ['customers', deferred],
    queryFn: () => listCustomers(deferred),
    placeholderData: keepPreviousData,
  })
  const customers = data ?? []

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="ลูกค้า"
        title="ลูกค้า"
        description={data ? `${number(customers.length)} คน · เรียงตามยอดซื้อสะสม` : ' '}
      />
      <div className="mb-4 max-w-sm">
        <div className="relative">
          <MagnifyingGlassIcon size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ชื่อ เบอร์โทร หรือ IG / LINE"
            className="h-10 pl-10"
            aria-label="ค้นหาลูกค้า"
          />
        </div>
      </div>

      {isPending ? (
        <Card className="space-y-3 p-5">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </Card>
      ) : customers.length === 0 ? (
        <Card>
          <EmptyState icon={<UsersThreeIcon size={22} />} title="ไม่พบลูกค้า" />
        </Card>
      ) : (
        <div className={cn('transition-opacity', isPlaceholderData && 'opacity-60')}>
          <Card className="hidden overflow-hidden md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-3">
                  <th className="py-3 pl-5 pr-3 font-medium">ลูกค้า</th>
                  <th className="px-3 py-3 font-medium">ติดต่อ</th>
                  <th className="px-3 py-3 text-right font-medium">ออเดอร์</th>
                  <th className="px-3 py-3 text-right font-medium">ยอดซื้อสะสม</th>
                  <th className="py-3 pl-3 pr-5 text-right font-medium">ซื้อล่าสุด</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {customers.map((c) => (
                  <tr key={c.id} onClick={() => setOpen(c)} className="cursor-pointer transition-colors hover:bg-canvas/70">
                    <td className="py-3 pl-5 pr-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={c.name} />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">{c.name}</p>
                          {c.socialHandle && <p className="truncate text-xs text-ink-3">{c.socialHandle}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="tabular px-3 py-3 text-ink-2">{c.phone ?? '—'}</td>
                    <td className="tabular px-3 py-3 text-right text-ink-2">{number(c.orderCount)}</td>
                    <td className="tabular px-3 py-3 text-right font-medium text-ink">{money(c.totalSpent)}</td>
                    <td className="py-3 pl-3 pr-5 text-right text-ink-3">{c.lastOrderedAt ? date(c.lastOrderedAt) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <ul className="grid gap-2.5 md:hidden">
            {customers.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setOpen(c)} className="w-full text-left">
                  <Card className="flex items-center gap-3 p-4">
                    <Avatar name={c.name} className="size-10" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink">{c.name}</p>
                      <p className="truncate text-xs text-ink-3">
                        {number(c.orderCount)} ออเดอร์ · ล่าสุด {c.lastOrderedAt ? date(c.lastOrderedAt) : '—'}
                      </p>
                    </div>
                    <p className="tabular text-sm font-semibold text-ink">{money(c.totalSpent)}</p>
                  </Card>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <CustomerSheet customer={open} onClose={() => setOpen(null)} />
    </div>
  )
}

function CustomerSheet({ customer, onClose }: { customer: CustomerSummary | null; onClose: () => void }) {
  const orders = useQuery({
    queryKey: ['customer-orders', customer?.id],
    queryFn: () => getCustomerOrders(customer!.id),
    enabled: !!customer,
  })
  return (
    <Sheet
      open={!!customer}
      onOpenChange={(o) => !o && onClose()}
      title={customer?.name ?? ''}
      description={customer ? `ลูกค้าตั้งแต่ ${date(customer.createdAt)}` : ' '}
    >
      {customer && (
        <div className="flex flex-col gap-7">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line">
            {[
              ['ยอดซื้อสะสม', money(customer.totalSpent)],
              ['จำนวนออเดอร์', number(customer.orderCount)],
            ].map(([k, v]) => (
              <div key={k} className="bg-surface p-4">
                <dt className="text-xs text-ink-3">{k}</dt>
                <dd className="mt-1 text-lg font-semibold text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <section className="space-y-1 text-sm">
            <h3 className="eyebrow mb-2">ข้อมูลติดต่อ</h3>
            <p className="tabular text-ink">{customer.phone ?? '—'}</p>
            {customer.email && <p className="text-ink-2">{customer.email}</p>}
            {customer.socialHandle && <p className="text-ink-2">{customer.socialHandle}</p>}
            {customer.address && <p className="leading-relaxed text-ink-2">{customer.address}</p>}
          </section>
          <section>
            <h3 className="eyebrow mb-3">ประวัติการซื้อ</h3>
            {orders.isPending ? (
              <Skeleton className="h-32" />
            ) : (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {orders.data?.map((o) => (
                  <li key={o.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-ink">
                        {o.items[0]!.productName}
                        {o.items.length > 1 && <span className="text-ink-3"> +{o.items.length - 1}</span>}
                      </p>
                      <p className="text-xs text-ink-3">
                        <span className="font-mono">{o.orderNo}</span> · {date(o.orderedAt)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="tabular text-sm font-medium text-ink">{money(o.total)}</span>
                      <OrderStatusBadge status={o.status} />
                    </div>
                  </li>
                ))}
                {orders.data?.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-3">ยังไม่มีออเดอร์</li>}
              </ul>
            )}
          </section>
        </div>
      )}
    </Sheet>
  )
}
