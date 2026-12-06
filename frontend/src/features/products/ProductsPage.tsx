import { DotsThreeIcon, HandbagIcon, MagnifyingGlassIcon, PencilSimpleIcon, PlusIcon, TrashIcon } from '@phosphor-icons/react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/PageHeader'
import { GradeChip, StockBadge, TypeLabel } from '@/components/product/badges'
import { ProductThumb } from '@/components/product/ProductThumb'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/field'
import { ConfirmDialog, Menu, MenuItem } from '@/components/ui/overlay'
import { Card, EmptyState, Segmented, Skeleton } from '@/components/ui/primitives'
import { deleteProduct, listProducts, productCounts, type ProductFilters } from '@/lib/api'
import { PRODUCT_TYPE_LABEL } from '@/lib/constants'
import { money, number } from '@/lib/format'
import type { Product, ProductType } from '@/lib/types'
import { cn } from '@/lib/utils'

type TypeFilter = ProductType | 'ALL'
type StatusFilter = NonNullable<ProductFilters['status']>

function stockText(p: Product) {
  if (p.type === 'BAG') return p.quantity > 0 ? '1 ใบ' : '—'
  return `${number(p.quantity)} ชิ้น`
}

export function ProductsPage() {
  const [params, setParams] = useSearchParams()
  const type = (params.get('type') as TypeFilter) || 'ALL'
  const status = (params.get('status') as StatusFilter) || 'ALL'
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [toDelete, setToDelete] = useState<Product | null>(null)
  const navigate = useNavigate()
  const qc = useQueryClient()

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value === 'ALL') next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  const counts = useQuery({ queryKey: ['product-counts'], queryFn: productCounts })
  const list = useQuery({
    queryKey: ['products', { type, status, search: deferredSearch }],
    queryFn: () => listProducts({ type, status, search: deferredSearch }),
    placeholderData: keepPreviousData,
  })

  const del = useMutation({
    mutationFn: (id: number) => deleteProduct(id),
    onSuccess: () => {
      toast.success(`ลบ "${toDelete?.name}" แล้ว`)
      setToDelete(null)
      qc.invalidateQueries({ queryKey: ['products'] })
      qc.invalidateQueries({ queryKey: ['product-counts'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'ลบไม่สำเร็จ'),
  })

  const items = list.data ?? []

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="คลังสินค้า"
        title="สินค้า"
        description={counts.data ? `ทั้งหมด ${number(counts.data.ALL)} รายการ` : ' '}
        actions={
          <Link to="/products/new" className={buttonVariants({ variant: 'primary' })}>
            <PlusIcon size={16} weight="bold" />
            เพิ่มสินค้า
          </Link>
        }
      />

      {/* Filters — one row above the content they scope */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <Segmented<TypeFilter>
          ariaLabel="หมวดสินค้า"
          value={type}
          onChange={(v) => setParam('type', v)}
          options={[
            { value: 'ALL', label: 'ทั้งหมด', count: counts.data?.ALL },
            { value: 'BAG', label: PRODUCT_TYPE_LABEL.BAG, count: counts.data?.BAG },
            { value: 'COSMETIC', label: PRODUCT_TYPE_LABEL.COSMETIC, count: counts.data?.COSMETIC },
            { value: 'OTHER', label: PRODUCT_TYPE_LABEL.OTHER, count: counts.data?.OTHER },
          ]}
        />
        <div className="flex flex-1 gap-2 lg:justify-end">
          <div className="relative flex-1 lg:max-w-xs">
            <MagnifyingGlassIcon size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาสินค้า"
              className="h-10 pl-10"
              aria-label="ค้นหาสินค้า"
            />
          </div>
          <Select
            value={status}
            onChange={(e) => setParam('status', e.target.value)}
            aria-label="สถานะ"
            className="w-36 shrink-0 [&_select]:h-10"
          >
            <option value="ALL">ทุกสถานะ</option>
            <option value="ACTIVE">พร้อมขาย</option>
            <option value="SOLD_OUT">หมด / ขายแล้ว</option>
            <option value="INACTIVE">พักขาย</option>
          </Select>
        </div>
      </div>

      {list.isPending ? (
        <ListSkeleton />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<HandbagIcon size={22} />}
            title={search ? 'ไม่พบสินค้าที่ค้นหา' : 'ยังไม่มีสินค้า'}
            description={search ? 'ลองค้นหาด้วยคำอื่น หรือเปลี่ยนตัวกรอง' : 'เริ่มเพิ่มสินค้าชิ้นแรกของร้าน'}
            action={
              !search && (
                <Link to="/products/new" className={buttonVariants({ variant: 'primary' })}>
                  <PlusIcon size={16} weight="bold" /> เพิ่มสินค้า
                </Link>
              )
            }
          />
        </Card>
      ) : (
        <div className={cn('transition-opacity', list.isPlaceholderData && 'opacity-60')}>
          {/* Desktop table */}
          <Card className="hidden overflow-hidden md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-3">
                  <th className="py-3 pl-5 pr-3 font-medium">สินค้า</th>
                  <th className="px-3 py-3 font-medium">หมวด</th>
                  <th className="px-3 py-3 text-right font-medium">ราคาขาย</th>
                  <th className="px-3 py-3 text-right font-medium">คงเหลือ</th>
                  <th className="px-3 py-3 font-medium">สถานะ</th>
                  <th className="w-14 py-3 pr-4" aria-label="จัดการ" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => navigate(`/products/${p.id}`)}
                    className="group cursor-pointer transition-colors hover:bg-canvas/70"
                  >
                    <td className="py-3 pl-5 pr-3">
                      <div className="flex items-center gap-3.5">
                        <ProductThumb url={p.images[0]?.url} name={p.name} brand={p.brand?.name} type={p.type} />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-4">
                            {p.name}
                          </p>
                          <p className="mt-0.5 flex items-center gap-2 text-xs text-ink-3">
                            <span>{p.brand?.name ?? 'ไม่ระบุแบรนด์'}</span>
                            <span aria-hidden>·</span>
                            <span className="font-mono">{p.sku}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <TypeLabel type={p.type} />
                        {p.bag && <GradeChip grade={p.bag.conditionGrade} />}
                      </div>
                    </td>
                    <td className="tabular px-3 py-3 text-right font-medium text-ink">{money(p.price)}</td>
                    <td className="tabular px-3 py-3 text-right text-ink-2">{stockText(p)}</td>
                    <td className="px-3 py-3">
                      <StockBadge product={p} />
                    </td>
                    <td className="py-3 pr-4" onClick={(e) => e.stopPropagation()}>
                      <RowMenu product={p} onDelete={() => setToDelete(p)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Mobile cards */}
          <ul className="grid gap-2.5 md:hidden">
            {items.map((p) => (
              <li key={p.id}>
                <Card className="flex items-center gap-3.5 p-3">
                  <Link to={`/products/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3.5">
                    <ProductThumb url={p.images[0]?.url} name={p.name} brand={p.brand?.name} type={p.type} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-[14.5px] font-medium leading-snug text-ink">{p.name}</p>
                      <p className="mt-0.5 truncate text-xs text-ink-3">
                        {p.brand?.name ?? '—'} · <span className="font-mono">{p.sku}</span>
                      </p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <span className="tabular text-[15px] font-semibold text-ink">{money(p.price)}</span>
                        <StockBadge product={p} />
                      </div>
                    </div>
                  </Link>
                  <RowMenu product={p} onDelete={() => setToDelete(p)} />
                </Card>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="ลบสินค้านี้?"
        description={
          <>
            <span className="font-medium text-ink">{toDelete?.name}</span> จะหายจากรายการสินค้า
            แต่ประวัติการขายเดิมยังอยู่ครบ
          </>
        }
        confirmLabel="ลบสินค้า"
        pending={del.isPending}
        onConfirm={() => toDelete && del.mutate(toDelete.id)}
      />
    </div>
  )
}

function RowMenu({ product, onDelete }: { product: Product; onDelete: () => void }) {
  const navigate = useNavigate()
  return (
    <Menu
      trigger={
        <Button variant="ghost" size="icon-sm" aria-label={`จัดการ ${product.name}`}>
          <DotsThreeIcon size={20} weight="bold" />
        </Button>
      }
    >
      <MenuItem icon={<PencilSimpleIcon size={16} />} onSelect={() => navigate(`/products/${product.id}`)}>
        แก้ไข
      </MenuItem>
      <MenuItem icon={<TrashIcon size={16} />} danger onSelect={onDelete}>
        ลบสินค้า
      </MenuItem>
    </Menu>
  )
}

function ListSkeleton() {
  return (
    <Card className="divide-y divide-line">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-3.5 px-5 py-3">
          <Skeleton className="size-12 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/5" />
          </div>
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </Card>
  )
}
