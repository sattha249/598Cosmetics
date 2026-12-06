import { initials } from '@/lib/format'
import type { ProductType } from '@/lib/types'
import { cn } from '@/lib/utils'

const TINT: Record<ProductType, string> = {
  BAG: 'bg-[#eee4d6] text-[#7a5f43]',
  COSMETIC: 'bg-[#efe2e4] text-[#84495a]',
  OTHER: 'bg-[#e3e5da] text-[#5c6448]',
}

const SIZE = {
  xs: { box: 'size-9 rounded-lg', text: 'text-[11px]' },
  sm: { box: 'size-12 rounded-xl', text: 'text-[13px]' },
  md: { box: 'size-16 rounded-xl', text: 'text-base' },
  lg: { box: 'w-full rounded-2xl', text: 'text-5xl' },
} as const

/** Product image, or a monogram tile when there is no photo yet */
export function ProductThumb({
  url,
  name,
  brand,
  type,
  size = 'sm',
  className,
}: {
  url?: string | null
  name: string
  brand?: string | null
  type: ProductType
  size?: keyof typeof SIZE
  className?: string
}) {
  const s = SIZE[size]
  if (url) {
    return (
      <img
        src={url}
        alt={name}
        loading="lazy"
        className={cn('aspect-square shrink-0 border border-line bg-sunken object-cover', s.box, className)}
      />
    )
  }
  return (
    <div
      role="img"
      aria-label={name}
      className={cn(
        'relative grid aspect-square shrink-0 place-items-center overflow-hidden border border-black/[0.04]',
        TINT[type],
        s.box,
        className,
      )}
    >
      <span className={cn('font-display font-medium tracking-[0.06em]', s.text)}>
        {initials(brand ?? name).slice(0, 2)}
      </span>
      <span className="pointer-events-none absolute inset-[14%] rounded-[inherit] border border-current opacity-[0.14]" />
    </div>
  )
}
