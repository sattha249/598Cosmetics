import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowLeftIcon,
  CheckIcon,
  DropIcon,
  HandbagIcon,
  SparkleIcon,
  TrashIcon,
  type Icon,
} from '@phosphor-icons/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Controller, useForm, useWatch, type Control, type UseFormRegister, type FieldErrors } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button, buttonVariants } from '@/components/ui/button'
import { AffixInput, Field, Input, Textarea } from '@/components/ui/field'
import { ConfirmDialog } from '@/components/ui/overlay'
import { Card, Skeleton } from '@/components/ui/primitives'
import { createProduct, deleteProduct, getProduct, listBrands, suggestSku, updateProduct } from '@/lib/api'
import {
  BAG_CONDITION_LABEL,
  BAG_CONDITIONS,
  BAG_INCLUDED_ITEM_LABEL,
  BAG_INCLUDED_ITEMS,
  PRODUCT_TYPE_LABEL,
} from '@/lib/constants'
import { dateTime, money, percent } from '@/lib/format'
import type { Product, ProductInput, ProductType } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ImageManager, type ManagedImage } from './ImageManager'

// ------------------------------------------------------------------ schema
const toNumberOrNull = (v: unknown) => (v === '' || v == null ? null : Number(v))
const toNumber = (v: unknown) => (v === '' || v == null ? Number.NaN : Number(v))
const text = (max: number) => z.string().trim().max(max, `ยาวได้ไม่เกิน ${max} ตัวอักษร`)

const schema = z
  .object({
    type: z.enum(['BAG', 'COSMETIC', 'OTHER']),
    name: text(200).min(1, 'กรุณากรอกชื่อสินค้า'),
    brandName: text(100),
    sku: text(40).min(1, 'กรุณากรอกรหัสสินค้า'),
    description: text(4000),
    price: z.number({ error: 'กรุณากรอกราคาขาย' }).positive('ราคาต้องมากกว่า 0'),
    costPrice: z.number().nonnegative('ราคาทุนติดลบไม่ได้').nullable(),
    quantity: z.number({ error: 'กรุณากรอกจำนวน' }).int('ต้องเป็นจำนวนเต็ม').min(0, 'ติดลบไม่ได้'),
    active: z.boolean(),
    bag: z.object({
      model: text(120),
      conditionGrade: z.enum(['N', 'S', 'A', 'AB', 'B', 'C']),
      conditionNote: text(1000),
      serialNo: text(80),
      color: text(80),
      material: text(80),
      size: text(80),
      productionYear: z
        .number()
        .int()
        .min(1950, 'ปีไม่ถูกต้อง')
        .max(new Date().getFullYear(), 'ปีไม่ถูกต้อง')
        .nullable(),
      includedItems: z.array(z.enum(['BOX', 'DUST_BAG', 'RECEIPT', 'AUTH_CARD', 'STRAP', 'LOCK_KEY', 'CERTIFICATE', 'OTHER'])),
      authenticationNote: text(500),
    }),
    cosmetic: z.object({
      sizeLabel: text(40),
      shade: text(80),
      lotNo: text(60),
      manufacturedAt: z.string(),
      expiresAt: z.string(),
      fdaNotificationNo: text(40),
    }),
  })
  .superRefine((v, ctx) => {
    if (v.type === 'BAG' && v.quantity > 1) {
      ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'กระเป๋ามือสองนับเป็นชิ้นเดียว (0 หรือ 1)' })
    }
    const { manufacturedAt, expiresAt } = v.cosmetic
    if (v.type === 'COSMETIC' && manufacturedAt && expiresAt && expiresAt <= manufacturedAt) {
      ctx.addIssue({ code: 'custom', path: ['cosmetic', 'expiresAt'], message: 'วันหมดอายุต้องหลังวันผลิต' })
    }
  })

type FormValues = z.infer<typeof schema>

function emptyValues(type: ProductType, sku: string): FormValues {
  return {
    type,
    name: '',
    brandName: '',
    sku,
    description: '',
    price: Number.NaN,
    costPrice: null,
    quantity: 1,
    active: true,
    bag: {
      model: '',
      conditionGrade: 'A',
      conditionNote: '',
      serialNo: '',
      color: '',
      material: '',
      size: '',
      productionYear: null,
      includedItems: ['DUST_BAG'],
      authenticationNote: '',
    },
    cosmetic: { sizeLabel: '', shade: '', lotNo: '', manufacturedAt: '', expiresAt: '', fdaNotificationNo: '' },
  }
}

function valuesFromProduct(p: Product): FormValues {
  const base = emptyValues(p.type, p.sku)
  return {
    ...base,
    name: p.name,
    brandName: p.brand?.name ?? '',
    description: p.description ?? '',
    price: p.price,
    costPrice: p.costPrice,
    quantity: p.quantity,
    active: p.status === 'ACTIVE',
    bag: p.bag
      ? {
          model: p.bag.model ?? '',
          conditionGrade: p.bag.conditionGrade,
          conditionNote: p.bag.conditionNote ?? '',
          serialNo: p.bag.serialNo ?? '',
          color: p.bag.color ?? '',
          material: p.bag.material ?? '',
          size: p.bag.size ?? '',
          productionYear: p.bag.productionYear,
          includedItems: p.bag.includedItems,
          authenticationNote: p.bag.authenticationNote ?? '',
        }
      : base.bag,
    cosmetic: p.cosmetic
      ? {
          sizeLabel: p.cosmetic.sizeLabel ?? '',
          shade: p.cosmetic.shade ?? '',
          lotNo: p.cosmetic.lotNo ?? '',
          manufacturedAt: p.cosmetic.manufacturedAt ?? '',
          expiresAt: p.cosmetic.expiresAt ?? '',
          fdaNotificationNo: p.cosmetic.fdaNotificationNo ?? '',
        }
      : base.cosmetic,
  }
}

const orNull = (s: string) => (s.trim() ? s.trim() : null)

function toInput(v: FormValues, images: ManagedImage[]): ProductInput {
  return {
    sku: v.sku,
    type: v.type,
    name: v.name,
    brandName: orNull(v.brandName),
    description: orNull(v.description),
    price: v.price,
    costPrice: v.costPrice,
    quantity: v.quantity,
    status: v.active ? 'ACTIVE' : 'INACTIVE',
    images: images.map(({ url, publicId }) => ({ url, publicId })),
    bag:
      v.type === 'BAG'
        ? {
            model: orNull(v.bag.model),
            conditionGrade: v.bag.conditionGrade,
            conditionNote: orNull(v.bag.conditionNote),
            serialNo: orNull(v.bag.serialNo),
            color: orNull(v.bag.color),
            material: orNull(v.bag.material),
            size: orNull(v.bag.size),
            productionYear: v.bag.productionYear,
            includedItems: v.bag.includedItems,
            authenticationNote: orNull(v.bag.authenticationNote),
          }
        : null,
    cosmetic:
      v.type === 'COSMETIC'
        ? {
            sizeLabel: orNull(v.cosmetic.sizeLabel),
            shade: orNull(v.cosmetic.shade),
            lotNo: orNull(v.cosmetic.lotNo),
            manufacturedAt: orNull(v.cosmetic.manufacturedAt),
            expiresAt: orNull(v.cosmetic.expiresAt),
            fdaNotificationNo: orNull(v.cosmetic.fdaNotificationNo),
          }
        : null,
  }
}

// ------------------------------------------------------------------ page
export function ProductFormPage() {
  const { id } = useParams()
  const productId = id ? Number(id) : null

  const product = useQuery({
    queryKey: ['product', productId],
    queryFn: () => getProduct(productId!),
    enabled: productId != null,
  })
  const initialSku = useQuery({
    queryKey: ['suggest-sku', 'BAG'],
    queryFn: () => suggestSku('BAG'),
    enabled: productId == null,
    staleTime: Infinity,
    gcTime: 0,
  })

  if (productId != null) {
    if (product.isPending) return <FormSkeleton />
    if (product.isError)
      return (
        <div className="py-20 text-center">
          <p className="font-display text-xl">ไม่พบสินค้านี้</p>
          <Link to="/products" className={cn(buttonVariants({ variant: 'secondary' }), 'mt-6')}>
            กลับไปหน้าสินค้า
          </Link>
        </div>
      )
    return <ProductForm key={productId} product={product.data} />
  }
  if (initialSku.isPending) return <FormSkeleton />
  return <ProductForm key="new" initialSku={initialSku.data ?? ''} />
}

const TYPE_OPTIONS: Array<{ value: ProductType; icon: Icon; hint: string }> = [
  { value: 'BAG', icon: HandbagIcon, hint: 'แบรนด์เนมมือสอง' },
  { value: 'COSMETIC', icon: DropIcon, hint: 'มีวันหมดอายุ / lot' },
  { value: 'OTHER', icon: SparkleIcon, hint: 'แอคเซสซอรี น้ำหอม ฯลฯ' },
]

function ProductForm({ product, initialSku }: { product?: Product; initialSku?: string }) {
  const isEdit = !!product
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [images, setImages] = useState<ManagedImage[]>(
    () => product?.images.map((img) => ({ key: String(img.id), url: img.url, publicId: img.publicId })) ?? [],
  )
  const [confirmDelete, setConfirmDelete] = useState(false)
  const brands = useQuery({ queryKey: ['brands'], queryFn: listBrands })

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: product ? valuesFromProduct(product) : emptyValues('BAG', initialSku ?? ''),
    mode: 'onTouched',
  })
  const type = useWatch({ control, name: 'type' })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['products'] })
    qc.invalidateQueries({ queryKey: ['product-counts'] })
    qc.invalidateQueries({ queryKey: ['dashboard'] })
    qc.invalidateQueries({ queryKey: ['brands'] })
  }

  const save = useMutation({
    mutationFn: (input: ProductInput) => (isEdit ? updateProduct(product.id, input) : createProduct(input)),
    onSuccess: (p) => {
      invalidate()
      qc.setQueryData(['product', p.id], p)
      toast.success(isEdit ? 'บันทึกการแก้ไขแล้ว' : `เพิ่ม "${p.name}" แล้ว`)
      navigate('/products')
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'บันทึกไม่สำเร็จ'),
  })

  const del = useMutation({
    mutationFn: () => deleteProduct(product!.id),
    onSuccess: () => {
      invalidate()
      toast.success('ลบสินค้าแล้ว')
      navigate('/products')
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'ลบไม่สำเร็จ'),
  })

  const onSubmit = handleSubmit(
    (v) => {
      if (images.some((i) => i.uploading)) {
        toast.warning('รอให้รูปอัปโหลดเสร็จก่อน')
        return
      }
      save.mutate(toInput(v, images))
    },
    () => toast.error('กรอกข้อมูลไม่ครบ — ตรวจช่องที่มีข้อความสีแดง'),
  )

  async function changeType(next: ProductType) {
    setValue('type', next, { shouldDirty: true })
    if (next === 'BAG') setValue('quantity', Math.min(getValues('quantity') || 1, 1))
    // keep the SKU prefix in step with the category while it is still the suggested one
    const sku = getValues('sku')
    if (/^(BAG|COS|OTH)-\d{5}$/.test(sku)) setValue('sku', await suggestSku(next))
  }

  const saving = save.isPending

  return (
    <form onSubmit={onSubmit} noValidate className="animate-fade-up pb-24 lg:pb-0">
      {/* Header */}
      <div className="mb-7 lg:mb-9">
        <Link to="/products" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-2 hover:text-ink">
          <ArrowLeftIcon size={14} weight="bold" /> สินค้าทั้งหมด
        </Link>
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-[28px] font-medium leading-tight text-ink sm:text-[34px]">
              {isEdit ? product.name : 'เพิ่มสินค้าใหม่'}
            </h1>
            <p className="mt-1.5 text-[14px] text-ink-3">
              {isEdit ? (
                <>
                  <span className="font-mono">{product.sku}</span> · แก้ไขล่าสุด {dateTime(product.updatedAt)}
                </>
              ) : (
                'กรอกข้อมูลและเพิ่มรูป แล้วกดบันทึก'
              )}
            </p>
          </div>
          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            {isEdit && (
              <Button variant="ghost" onClick={() => setConfirmDelete(true)} className="text-bad hover:bg-bad-soft hover:text-bad">
                <TrashIcon size={16} /> ลบ
              </Button>
            )}
            <Link to="/products" className={buttonVariants({ variant: 'secondary' })}>
              ยกเลิก
            </Link>
            <Button type="submit" disabled={saving}>
              {saving ? 'กำลังบันทึก…' : 'บันทึกสินค้า'}
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Right column (first on mobile): images + status + margin */}
        <div className="flex flex-col gap-5 lg:sticky lg:top-8 lg:order-2 lg:col-span-5 xl:col-span-4">
          <Card className="p-5 sm:p-6">
            <SectionTitle title="รูปสินค้า" description="รูปแรกคือรูปหลักที่แสดงในรายการ" />
            <div className="mt-5">
              <ImageManager value={images} onChange={setImages} />
            </div>
          </Card>
          <Card className="p-5 sm:p-6">
            <Controller
              control={control}
              name="active"
              render={({ field }) => (
                <label className="flex cursor-pointer items-center justify-between gap-4">
                  <span>
                    <span className="block text-[14.5px] font-medium text-ink">เปิดขาย</span>
                    <span className="block text-[13px] text-ink-3">
                      {field.value ? 'แสดงเป็นสินค้าพร้อมขาย' : 'พักขายไว้ชั่วคราว'}
                    </span>
                  </span>
                  <Switch checked={field.value} onChange={field.onChange} />
                </label>
              )}
            />
            <MarginSummary control={control} />
          </Card>
        </div>

        {/* Left column: fields */}
        <div className="flex flex-col gap-5 lg:order-1 lg:col-span-7 xl:col-span-8">
          <Card className="p-5 sm:p-6">
            <SectionTitle n="01" title="หมวดสินค้า" description={isEdit ? 'เปลี่ยนหมวดหลังสร้างแล้วไม่ได้' : 'เลือกหมวดเพื่อแสดงช่องข้อมูลที่ตรงกับสินค้า'} />
            <div role="radiogroup" aria-label="หมวดสินค้า" className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {TYPE_OPTIONS.map(({ value, icon: Ico, hint }) => {
                const active = type === value
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={isEdit && !active}
                    onClick={() => !isEdit && void changeType(value)}
                    className={cn(
                      'relative flex items-center gap-3 rounded-xl border px-4 py-3.5 text-left transition-all sm:flex-col sm:items-start sm:gap-4',
                      active
                        ? 'border-ink bg-surface shadow-[0_0_0_1px_var(--color-ink)]'
                        : 'border-line-strong hover:border-ink-3 disabled:opacity-40',
                    )}
                  >
                    <span
                      className={cn(
                        'grid size-9 place-items-center rounded-full',
                        active ? 'bg-ink text-surface' : 'bg-sunken text-ink-2',
                      )}
                    >
                      <Ico size={18} weight={active ? 'fill' : 'regular'} />
                    </span>
                    <span>
                      <span className="block text-[14.5px] font-medium text-ink">{PRODUCT_TYPE_LABEL[value]}</span>
                      <span className="block text-xs text-ink-3">{hint}</span>
                    </span>
                    {active && (
                      <CheckIcon size={16} weight="bold" className="absolute right-3.5 top-3.5 text-ink max-sm:top-1/2 max-sm:-translate-y-1/2" />
                    )}
                  </button>
                )
              })}
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionTitle n="02" title="ข้อมูลทั่วไป" />
            <div className="mt-5 grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
              <Field label="ชื่อสินค้า" required htmlFor="name" error={errors.name?.message} className="sm:col-span-2">
                <Input id="name" placeholder="เช่น Chanel Classic Flap Medium" aria-invalid={!!errors.name} {...register('name')} />
              </Field>
              <Field label="แบรนด์" htmlFor="brand" hint="เลือกจากรายการ หรือพิมพ์ชื่อแบรนด์ใหม่" error={errors.brandName?.message}>
                <Input id="brand" list="brand-options" autoComplete="off" placeholder="เช่น Chanel" {...register('brandName')} />
                <datalist id="brand-options">
                  {brands.data?.map((b) => <option key={b.id} value={b.name} />)}
                </datalist>
              </Field>
              <Field label="รหัสสินค้า (SKU)" required htmlFor="sku" hint="ระบบตั้งให้อัตโนมัติ แก้ไขได้" error={errors.sku?.message}>
                <Input id="sku" className="font-mono uppercase" aria-invalid={!!errors.sku} {...register('sku')} />
              </Field>
              <Field label="รายละเอียดสินค้า" htmlFor="description" error={errors.description?.message} className="sm:col-span-2">
                <Textarea
                  id="description"
                  rows={5}
                  placeholder="สภาพ จุดเด่น สิ่งที่ลูกค้าควรรู้"
                  {...register('description')}
                />
              </Field>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionTitle n="03" title="ราคาและสต็อก" />
            <div className="mt-5 grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-3">
              <Field label="ราคาขาย" required htmlFor="price" error={errors.price?.message}>
                <AffixInput
                  id="price"
                  prefix="฿"
                  inputMode="decimal"
                  type="number"
                  min={0}
                  step="any"
                  placeholder="0"
                  aria-invalid={!!errors.price}
                  {...register('price', { setValueAs: toNumber })}
                />
              </Field>
              <Field label="ราคาทุน" htmlFor="cost" hint="ใช้คิดกำไร ไม่แสดงให้ลูกค้าเห็น" error={errors.costPrice?.message}>
                <AffixInput
                  id="cost"
                  prefix="฿"
                  inputMode="decimal"
                  type="number"
                  min={0}
                  step="any"
                  placeholder="0"
                  {...register('costPrice', { setValueAs: toNumberOrNull })}
                />
              </Field>
              <Field
                label="จำนวนคงเหลือ"
                required
                htmlFor="qty"
                hint={type === 'BAG' ? '1 = มีของ, 0 = ขายแล้ว' : undefined}
                error={errors.quantity?.message}
              >
                <AffixInput
                  id="qty"
                  suffix={type === 'BAG' ? 'ใบ' : 'ชิ้น'}
                  inputMode="numeric"
                  type="number"
                  min={0}
                  max={type === 'BAG' ? 1 : undefined}
                  step={1}
                  aria-invalid={!!errors.quantity}
                  {...register('quantity', { setValueAs: toNumber })}
                />
              </Field>
            </div>
          </Card>

          {type === 'BAG' && <BagSection register={register} control={control} errors={errors} />}
          {type === 'COSMETIC' && <CosmeticSection register={register} errors={errors} />}
        </div>
      </div>

      {/* Mobile save bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-line bg-surface/95 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 backdrop-blur-md lg:hidden">
        {isEdit && (
          <Button variant="secondary" size="lg" onClick={() => setConfirmDelete(true)} aria-label="ลบสินค้า" className="w-12 px-0 text-bad">
            <TrashIcon size={18} />
          </Button>
        )}
        <Link to="/products" className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }), 'flex-1')}>
          ยกเลิก
        </Link>
        <Button type="submit" size="lg" disabled={saving} className="flex-[2]">
          {saving ? 'กำลังบันทึก…' : 'บันทึก'}
        </Button>
      </div>

      {isEdit && (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title="ลบสินค้านี้?"
          description={`"${product.name}" จะหายจากรายการสินค้า แต่ประวัติการขายเดิมยังอยู่ครบ`}
          confirmLabel="ลบสินค้า"
          pending={del.isPending}
          onConfirm={() => del.mutate()}
        />
      )}
    </form>
  )
}

// ------------------------------------------------------------------ sections
function SectionTitle({ n, title, description }: { n?: string; title: string; description?: string }) {
  return (
    <div className="flex items-baseline gap-3">
      {n && <span className="font-display text-[13px] text-gold">{n}</span>}
      <div>
        <h2 className="text-[16px] font-semibold text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-ink-3">{description}</p>}
      </div>
    </div>
  )
}

function BagSection({
  register,
  control,
  errors,
}: {
  register: UseFormRegister<FormValues>
  control: Control<FormValues>
  errors: FieldErrors<FormValues>
}) {
  return (
    <Card className="p-5 sm:p-6">
      <SectionTitle n="04" title="รายละเอียดกระเป๋า" description="ข้อมูลสภาพและความแท้ ช่วยให้ลูกค้าตัดสินใจง่ายขึ้น" />

      <Controller
        control={control}
        name="bag.conditionGrade"
        render={({ field }) => (
          <fieldset className="mt-6">
            <legend className="text-[13px] font-medium text-ink-2">
              เกรดสภาพ<span className="ml-0.5 text-accent">*</span>
            </legend>
            <div role="radiogroup" className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {BAG_CONDITIONS.map((g) => {
                const active = field.value === g
                return (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => field.onChange(g)}
                    className={cn(
                      'flex flex-col items-center gap-1 rounded-xl border px-2 py-3 transition-all',
                      active ? 'border-ink bg-ink text-surface' : 'border-line-strong text-ink hover:border-ink-3',
                    )}
                  >
                    <span className="font-display text-lg font-semibold leading-none">{g}</span>
                    <span className={cn('text-center text-[11px] leading-tight', active ? 'text-surface/75' : 'text-ink-3')}>
                      {BAG_CONDITION_LABEL[g]}
                    </span>
                  </button>
                )
              })}
            </div>
          </fieldset>
        )}
      />

      <div className="mt-5 grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
        <Field label="รายละเอียดตำหนิ" htmlFor="cnote" className="sm:col-span-2" error={errors.bag?.conditionNote?.message}>
          <Textarea id="cnote" rows={3} className="min-h-20" placeholder="เช่น มุมมีรอยถลอกเล็กน้อย ด้านในสะอาด" {...register('bag.conditionNote')} />
        </Field>
        <Field label="รุ่น" htmlFor="model">
          <Input id="model" placeholder="เช่น Classic Flap 25" {...register('bag.model')} />
        </Field>
        <Field label="Serial / Date code / Microchip" htmlFor="serial">
          <Input id="serial" className="font-mono" {...register('bag.serialNo')} />
        </Field>
        <Field label="สี / อะไหล่" htmlFor="color">
          <Input id="color" placeholder="เช่น Black / GHW" {...register('bag.color')} />
        </Field>
        <Field label="วัสดุ" htmlFor="material">
          <Input id="material" placeholder="เช่น Caviar, Lambskin" {...register('bag.material')} />
        </Field>
        <Field label="ขนาด" htmlFor="size">
          <Input id="size" placeholder="เช่น 25 × 16 × 6.5 cm" {...register('bag.size')} />
        </Field>
        <Field label="ปีที่ผลิต (ค.ศ.)" htmlFor="year" error={errors.bag?.productionYear?.message}>
          <Input
            id="year"
            type="number"
            inputMode="numeric"
            placeholder="เช่น 2021"
            className="tabular"
            {...register('bag.productionYear', { setValueAs: toNumberOrNull })}
          />
        </Field>
      </div>

      <Controller
        control={control}
        name="bag.includedItems"
        render={({ field }) => (
          <fieldset className="mt-6">
            <legend className="text-[13px] font-medium text-ink-2">อุปกรณ์ที่ได้</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {BAG_INCLUDED_ITEMS.map((item) => {
                const on = field.value.includes(item)
                return (
                  <button
                    key={item}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => field.onChange(on ? field.value.filter((x) => x !== item) : [...field.value, item])}
                    className={cn(
                      'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13.5px] transition-colors',
                      on ? 'border-ink bg-ink text-surface' : 'border-line-strong text-ink-2 hover:border-ink-3 hover:text-ink',
                    )}
                  >
                    {on && <CheckIcon size={13} weight="bold" />}
                    {BAG_INCLUDED_ITEM_LABEL[item]}
                  </button>
                )
              })}
            </div>
          </fieldset>
        )}
      />

      <Field label="การตรวจสอบของแท้" htmlFor="auth" className="mt-5" hint="เช่น ตรวจแท้โดย Entrupy เลขที่ใบรับรอง">
        <Input id="auth" {...register('bag.authenticationNote')} />
      </Field>
    </Card>
  )
}

function CosmeticSection({ register, errors }: { register: UseFormRegister<FormValues>; errors: FieldErrors<FormValues> }) {
  return (
    <Card className="p-5 sm:p-6">
      <SectionTitle n="04" title="รายละเอียดเครื่องสำอาง" description="ระบบจะเตือนเมื่อใกล้หมดอายุ" />
      <div className="mt-5 grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
        <Field label="ปริมาณ / ขนาด" htmlFor="sizeLabel">
          <Input id="sizeLabel" placeholder="เช่น 30 ml, 3.5 g" {...register('cosmetic.sizeLabel')} />
        </Field>
        <Field label="เฉดสี" htmlFor="shade">
          <Input id="shade" placeholder="เช่น Ruby Woo" {...register('cosmetic.shade')} />
        </Field>
        <Field label="เลขที่ใบรับจดแจ้ง (อย.)" htmlFor="fda">
          <Input id="fda" className="font-mono" placeholder="เช่น 10-1-6600000000" {...register('cosmetic.fdaNotificationNo')} />
        </Field>
        <Field label="Lot / Batch" htmlFor="lot">
          <Input id="lot" className="font-mono" {...register('cosmetic.lotNo')} />
        </Field>
        <Field label="วันผลิต" htmlFor="mfd">
          <Input id="mfd" type="date" {...register('cosmetic.manufacturedAt')} />
        </Field>
        <Field label="วันหมดอายุ" htmlFor="exp" error={errors.cosmetic?.expiresAt?.message}>
          <Input id="exp" type="date" aria-invalid={!!errors.cosmetic?.expiresAt} {...register('cosmetic.expiresAt')} />
        </Field>
      </div>
    </Card>
  )
}

function MarginSummary({ control }: { control: Control<FormValues> }) {
  const [price, cost] = useWatch({ control, name: ['price', 'costPrice'] })
  const valid = Number.isFinite(price) && price > 0 && cost != null && Number.isFinite(cost)
  const profit = valid ? price - cost : null
  return (
    <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5">
      <div>
        <dt className="text-[13px] text-ink-3">กำไรต่อชิ้น</dt>
        <dd className={cn('tabular mt-1 text-lg font-semibold', profit != null && profit < 0 ? 'text-bad' : 'text-ink')}>
          {profit != null ? money(profit) : '—'}
        </dd>
      </div>
      <div>
        <dt className="text-[13px] text-ink-3">อัตรากำไร</dt>
        <dd className="tabular mt-1 text-lg font-semibold text-ink">{profit != null ? percent(profit / price, 1) : '—'}</dd>
      </div>
    </dl>
  )
}

function Switch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }): ReactNode {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200',
        checked ? 'bg-good' : 'bg-line-strong',
      )}
    >
      <span
        className={cn(
          'absolute left-0.5 top-0.5 size-6 rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.2)] transition-transform duration-200 ease-[var(--ease-out-soft)]',
          checked && 'translate-x-5',
        )}
      />
    </button>
  )
}

function FormSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-8">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
      <Skeleton className="h-[420px] rounded-2xl lg:col-span-4" />
    </div>
  )
}
