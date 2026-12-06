import { useQuery } from '@tanstack/react-query'
import { OrderStatusBadge } from '@/components/product/badges'
import { ProductThumb } from '@/components/product/ProductThumb'
import { Sheet } from '@/components/ui/overlay'
import { Badge, Skeleton } from '@/components/ui/primitives'
import { getOrder } from '@/lib/api'
import { CHANNEL_LABEL, PAYMENT_METHOD_LABEL } from '@/lib/constants'
import { dateTime, money, number } from '@/lib/format'

export function OrderSheet({ orderId, onClose }: { orderId: number | null; onClose: () => void }) {
  const { data: o, isPending } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => getOrder(orderId!),
    enabled: orderId != null,
  })

  return (
    <Sheet
      open={orderId != null}
      onOpenChange={(open) => !open && onClose()}
      title={o ? <span className="font-mono text-[19px] tracking-tight">{o.orderNo}</span> : 'ออเดอร์'}
      description={o ? `สั่งเมื่อ ${dateTime(o.orderedAt)}` : ' '}
    >
      {isPending || !o ? (
        <div className="space-y-4">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : (
        <div className="flex flex-col gap-7">
          <div className="flex flex-wrap items-center gap-2">
            <OrderStatusBadge status={o.status} />
            <Badge tone="outline">{CHANNEL_LABEL[o.channel]}</Badge>
            {o.source === 'IMPORT' && <Badge tone="neutral">นำเข้าข้อมูล</Badge>}
          </div>

          <section>
            <h3 className="eyebrow mb-3">รายการสินค้า · {number(o.items.reduce((s, i) => s + i.quantity, 0))} ชิ้น</h3>
            <ul className="divide-y divide-line rounded-xl border border-line">
              {o.items.map((it) => (
                <li key={it.id} className="flex gap-3.5 p-3.5">
                  <ProductThumb url={it.imageUrl} name={it.productName} brand={it.brandName} type={it.productType} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-snug text-ink">{it.productName}</p>
                    <p className="mt-0.5 text-xs text-ink-3">
                      {it.brandName ?? '—'}
                      {it.sku && (
                        <>
                          {' · '}
                          <span className="font-mono">{it.sku}</span>
                        </>
                      )}
                    </p>
                    <p className="tabular mt-1.5 text-xs text-ink-2">
                      {number(it.quantity)} × {money(it.unitPrice)}
                    </p>
                  </div>
                  <p className="tabular text-sm font-semibold text-ink">{money(it.lineTotal)}</p>
                </li>
              ))}
            </ul>
            <dl className="tabular mt-4 space-y-1.5 text-sm">
              <div className="flex justify-between text-ink-2">
                <dt>ยอดสินค้า</dt>
                <dd>{money(o.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-ink-2">
                <dt>ค่าจัดส่ง</dt>
                <dd>{o.shippingFee ? money(o.shippingFee) : 'ฟรี'}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2.5 text-base font-semibold text-ink">
                <dt>ยอดรวม</dt>
                <dd>{money(o.total)}</dd>
              </div>
            </dl>
          </section>

          <section className="grid gap-5 sm:grid-cols-2">
            <Info title="ลูกค้า">
              <p className="font-medium text-ink">{o.customer?.name ?? 'ลูกค้าทั่วไป'}</p>
              {o.customer?.phone && <p className="tabular text-ink-2">{o.customer.phone}</p>}
            </Info>
            <Info title="การชำระเงิน">
              <p className="text-ink">{o.paymentMethod ? PAYMENT_METHOD_LABEL[o.paymentMethod] : 'ยังไม่ชำระ'}</p>
              {o.paidAt && <p className="text-ink-3">{dateTime(o.paidAt)}</p>}
            </Info>
            {(o.shippingAddress || o.trackingNo) && (
              <Info title="การจัดส่ง" className="sm:col-span-2">
                {o.shippingName && <p className="text-ink">{o.shippingName}</p>}
                {o.shippingAddress && <p className="text-ink-2">{o.shippingAddress}</p>}
                {o.trackingNo && (
                  <p className="mt-1.5 text-ink-2">
                    {o.carrier} · <span className="font-mono text-ink">{o.trackingNo}</span>
                  </p>
                )}
              </Info>
            )}
          </section>
        </div>
      )}
    </Sheet>
  )
}

function Info({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <h3 className="eyebrow mb-2">{title}</h3>
      <div className="space-y-0.5 text-sm leading-relaxed">{children}</div>
    </div>
  )
}
