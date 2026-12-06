import { CircleNotchIcon, ImageSquareIcon, PlusIcon, StarIcon, XIcon } from '@phosphor-icons/react'
import { useLayoutEffect, useRef, useState, type DragEvent } from 'react'
import { toast } from 'sonner'
import { uploadImage } from '@/lib/api'
import { MAX_IMAGE_BYTES, MAX_PRODUCT_IMAGES } from '@/lib/constants'
import { cn } from '@/lib/utils'

export interface ManagedImage {
  key: string
  url: string
  publicId: string
  uploading?: boolean
}

const ACCEPT = 'image/jpeg,image/png,image/webp,image/avif'

/**
 * Main image + additional images. The first image is the main one
 * (sort_order lowest). Tapping another image makes it the main one.
 */
export function ImageManager({ value, onChange }: { value: ManagedImage[]; onChange: (next: ManagedImage[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const latest = useRef(value)
  useLayoutEffect(() => {
    latest.current = value
  }, [value])

  const commit = (fn: (cur: ManagedImage[]) => ManagedImage[]) => {
    const next = fn(latest.current)
    latest.current = next
    onChange(next)
  }

  async function addFiles(files: FileList | File[]) {
    const room = MAX_PRODUCT_IMAGES - latest.current.length
    const list = [...files]
    if (list.length > room) toast.warning(`เพิ่มได้อีก ${room} รูป (สูงสุด ${MAX_PRODUCT_IMAGES} รูปต่อสินค้า)`)
    const accepted = list.slice(0, Math.max(room, 0)).filter((f) => {
      if (!f.type.startsWith('image/')) {
        toast.error(`${f.name} ไม่ใช่ไฟล์รูปภาพ`)
        return false
      }
      if (f.size > MAX_IMAGE_BYTES) {
        toast.error(`${f.name} ใหญ่เกิน 5 MB`)
        return false
      }
      return true
    })
    const pending = accepted.map((f) => ({
      file: f,
      img: { key: crypto.randomUUID(), url: URL.createObjectURL(f), publicId: '', uploading: true },
    }))
    commit((cur) => [...cur, ...pending.map((p) => p.img)])
    await Promise.all(
      pending.map(async ({ file, img }) => {
        try {
          const res = await uploadImage(file)
          commit((cur) => cur.map((x) => (x.key === img.key ? { ...x, url: res.url, publicId: res.publicId, uploading: false } : x)))
        } catch (e) {
          toast.error(`อัปโหลด ${file.name} ไม่สำเร็จ`, { description: e instanceof Error ? e.message : undefined })
          commit((cur) => cur.filter((x) => x.key !== img.key))
        }
      }),
    )
  }

  const remove = (key: string) => commit((cur) => cur.filter((x) => x.key !== key))
  const makeMain = (key: string) =>
    commit((cur) => {
      const img = cur.find((x) => x.key === key)
      return img ? [img, ...cur.filter((x) => x.key !== key)] : cur
    })

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    if (e.dataTransfer.files.length) void addFiles(e.dataTransfer.files)
  }
  const dragProps = {
    onDragOver: (e: DragEvent) => {
      e.preventDefault()
      setDragging(true)
    },
    onDragLeave: () => setDragging(false),
    onDrop,
  }

  const [main, ...rest] = value
  const canAdd = value.length < MAX_PRODUCT_IMAGES

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files) void addFiles(e.target.files)
          e.target.value = ''
        }}
      />

      {!main ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          {...dragProps}
          className={cn(
            'flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-2xl border-[1.5px] border-dashed px-6 text-center transition-colors',
            dragging ? 'border-accent bg-accent-soft/60' : 'border-line-strong bg-canvas/60 hover:border-ink-3 hover:bg-canvas',
          )}
        >
          <span className="grid size-12 place-items-center rounded-full bg-surface text-ink-2 shadow-[0_0_0_1px_var(--color-line)]">
            <ImageSquareIcon size={22} />
          </span>
          <span>
            <span className="block text-[14.5px] font-medium text-ink">เพิ่มรูปสินค้า</span>
            <span className="mt-1 block text-[13px] text-ink-3">ลากรูปมาวาง หรือคลิกเพื่อเลือกไฟล์</span>
          </span>
          <span className="text-xs text-ink-3">JPG · PNG · WEBP ไม่เกิน 5 MB · สูงสุด {MAX_PRODUCT_IMAGES} รูป</span>
        </button>
      ) : (
        <div {...dragProps} className={cn('rounded-2xl transition-shadow', dragging && 'ring-2 ring-accent ring-offset-4 ring-offset-surface')}>
          <figure className="relative overflow-hidden rounded-2xl border border-line bg-sunken">
            <img src={main.url} alt="รูปหลัก" className="aspect-square w-full object-cover" />
            <figcaption className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2.5 py-1 text-[11.5px] font-medium text-white backdrop-blur">
              <StarIcon size={12} weight="fill" className="text-gold" /> รูปหลัก
            </figcaption>
            {main.uploading && <UploadingVeil />}
            <RemoveButton onClick={() => remove(main.key)} label="ลบรูปหลัก" />
          </figure>

          <p className="mb-2 mt-4 flex items-baseline justify-between text-[13px]">
            <span className="font-medium text-ink-2">รูปเพิ่มเติม</span>
            <span className="tabular text-ink-3">
              {value.length}/{MAX_PRODUCT_IMAGES}
            </span>
          </p>
          <ul className="grid grid-cols-4 gap-2">
            {rest.map((img, i) => (
              <li key={img.key} className="relative">
                <button
                  type="button"
                  onClick={() => makeMain(img.key)}
                  className="group block w-full overflow-hidden rounded-xl border border-line bg-sunken"
                  aria-label={`ตั้งรูปที่ ${i + 2} เป็นรูปหลัก`}
                  title="แตะเพื่อตั้งเป็นรูปหลัก"
                >
                  <img src={img.url} alt="" className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" />
                  <span className="absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-ink/70 to-transparent px-1.5 pb-1 pt-4 text-[10.5px] text-white group-hover:block">
                    ตั้งเป็นรูปหลัก
                  </span>
                </button>
                {img.uploading && <UploadingVeil small />}
                <RemoveButton small onClick={() => remove(img.key)} label={`ลบรูปที่ ${i + 2}`} />
              </li>
            ))}
            {canAdd && (
              <li>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="grid aspect-square w-full place-items-center rounded-xl border-[1.5px] border-dashed border-line-strong text-ink-3 transition-colors hover:border-ink-3 hover:text-ink"
                  aria-label="เพิ่มรูป"
                >
                  <PlusIcon size={18} />
                </button>
              </li>
            )}
          </ul>
          <p className="mt-2.5 text-xs text-ink-3">แตะรูปเพิ่มเติมเพื่อตั้งเป็นรูปหลัก · ลากไฟล์มาวางเพื่อเพิ่มรูป</p>
        </div>
      )}
    </div>
  )
}

function RemoveButton({ onClick, label, small }: { onClick: () => void; label: string; small?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        'absolute grid place-items-center rounded-full bg-surface/95 text-ink shadow-[0_1px_3px_rgb(26_23_20/0.25)] transition-colors hover:bg-bad hover:text-white',
        small ? 'right-1 top-1 size-6' : 'right-3 top-3 size-8',
      )}
    >
      <XIcon size={small ? 12 : 15} weight="bold" />
    </button>
  )
}

function UploadingVeil({ small }: { small?: boolean }) {
  return (
    <div className="absolute inset-0 grid place-items-center rounded-[inherit] bg-surface/60 backdrop-blur-[1px]">
      <CircleNotchIcon size={small ? 18 : 26} className="animate-spin text-ink-2" />
    </div>
  )
}
