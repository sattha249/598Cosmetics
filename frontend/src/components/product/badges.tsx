import { CheckCircleIcon, ClockIcon, PackageIcon, TruckIcon, XCircleIcon } from '@phosphor-icons/react'
import { ORDER_STATUS_LABEL, PRODUCT_TYPE_LABEL, PRODUCT_TYPE_SERIES } from '@/lib/constants'
import type { OrderStatus, Product, ProductType } from '@/lib/types'
import { Badge } from '@/components/ui/primitives'

export function StockBadge({ product }: { product: Pick<Product, 'quantity' | 'status' | 'type'> }) {
  if (product.status === 'INACTIVE') return <Badge tone="outline">พักขาย</Badge>
  if (product.quantity === 0)
    return (
      <Badge tone="neutral" dot>
        {product.type === 'BAG' ? 'ขายแล้ว' : 'หมด'}
      </Badge>
    )
  if (product.type !== 'BAG' && product.quantity <= 2)
    return (
      <Badge tone="warn" dot>
        ใกล้หมด
      </Badge>
    )
  return (
    <Badge tone="good" dot>
      พร้อมขาย
    </Badge>
  )
}

const STATUS_META: Record<OrderStatus, { tone: 'neutral' | 'good' | 'warn' | 'bad' | 'accent'; icon: typeof ClockIcon }> = {
  PENDING: { tone: 'warn', icon: ClockIcon },
  PAID: { tone: 'accent', icon: CheckCircleIcon },
  SHIPPED: { tone: 'neutral', icon: TruckIcon },
  COMPLETED: { tone: 'good', icon: PackageIcon },
  CANCELLED: { tone: 'bad', icon: XCircleIcon },
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { tone, icon: Ico } = STATUS_META[status]
  return (
    <Badge tone={tone}>
      <Ico size={13} weight="bold" aria-hidden />
      {ORDER_STATUS_LABEL[status]}
    </Badge>
  )
}

/** Category label keyed by its fixed series swatch */
export function TypeLabel({ type, className }: { type: ProductType; className?: string }) {
  return (
    <span className={className ?? 'inline-flex items-center gap-2 text-sm text-ink-2'}>
      <span className="size-2 rounded-[3px]" style={{ background: PRODUCT_TYPE_SERIES[type] }} aria-hidden />
      {PRODUCT_TYPE_LABEL[type]}
    </span>
  )
}

export function GradeChip({ grade }: { grade: string }) {
  return (
    <span
      className="inline-grid h-6 min-w-6 place-items-center rounded-md border border-line-strong bg-surface px-1.5 font-display text-[13px] font-semibold text-ink"
      title={`เกรด ${grade}`}
    >
      {grade}
    </span>
  )
}
