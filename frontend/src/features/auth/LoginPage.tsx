import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRightIcon, EyeIcon, EyeSlashIcon, LockSimpleIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { Wordmark } from '@/components/layout/Wordmark'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/field'
import { useAuth } from '@/lib/auth'

const schema = z.object({
  email: z.string().trim().min(1, 'กรุณากรอกอีเมล').email('รูปแบบอีเมลไม่ถูกต้อง'),
  password: z.string().min(1, 'กรุณากรอกรหัสผ่าน'),
})
type Values = z.infer<typeof schema>
const YEAR = new Date().getFullYear()

function EditorialPanel() {
  return (
    <div className="relative hidden overflow-hidden bg-[#191613] text-[#efe7db] lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
      {/* fine hairline grid + monogram ring — quiet texture, no imagery needed */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #efe7db 1px, transparent 1px), linear-gradient(to bottom, #efe7db 1px, transparent 1px)',
          backgroundSize: '72px 72px',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-40 -right-40 size-[560px] rounded-full border border-[#b8946a]/25"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -right-24 size-[400px] rounded-full border border-[#b8946a]/15"
      />

      <Wordmark size="lg" tone="light" className="relative" />

      <div className="relative max-w-md">
        <p className="eyebrow !text-[#b8946a]">Back office</p>
        <p className="mt-4 font-display text-[34px] font-light leading-[1.35] text-[#f5efe6] xl:text-[40px]">
          ดูแลทุกชิ้นงาน
          <br />
          ตั้งแต่ตู้โชว์จนถึงมือลูกค้า
        </p>
        <div className="mt-10 grid grid-cols-3 gap-6 border-t border-white/10 pt-6 text-sm text-[#bfb3a3]">
          <div>
            <p className="font-display text-lg text-[#f5efe6]">กระเป๋า</p>
            <p className="mt-0.5 text-xs">แบรนด์เนมมือสอง</p>
          </div>
          <div>
            <p className="font-display text-lg text-[#f5efe6]">ความงาม</p>
            <p className="mt-0.5 text-xs">เครื่องสำอางของแท้</p>
          </div>
          <div>
            <p className="font-display text-lg text-[#f5efe6]">ของสะสม</p>
            <p className="mt-0.5 text-xs">แอคเซสซอรีและน้ำหอม</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export function LoginPage() {
  const { token, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) })

  const from = (location.state as { from?: string } | null)?.from ?? '/'
  if (token) return <Navigate to={from} replace />

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setError(null)
    try {
      await signIn(email, password)
      navigate(from, { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'เข้าสู่ระบบไม่สำเร็จ')
    }
  })

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <EditorialPanel />
      <div className="flex flex-col px-6 py-10 sm:px-10">
        <Wordmark className="lg:hidden" />
        <div className="m-auto w-full max-w-[380px] animate-fade-up py-12">
          <span className="grid size-11 place-items-center rounded-full border border-line-strong bg-surface text-ink">
            <LockSimpleIcon size={18} />
          </span>
          <h1 className="mt-6 font-display text-[32px] font-medium leading-tight text-ink">เข้าสู่ระบบหลังบ้าน</h1>
          <p className="mt-2 text-[14.5px] text-ink-2">สำหรับเจ้าหน้าที่ร้านเท่านั้น</p>

          <form onSubmit={onSubmit} noValidate className="mt-9 flex flex-col gap-5">
            <Field label="อีเมล" htmlFor="email" error={errors.email?.message}>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="you@example.com"
                aria-invalid={!!errors.email}
                {...register('email')}
              />
            </Field>
            <Field label="รหัสผ่าน" htmlFor="password" error={errors.password?.message}>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  aria-invalid={!!errors.password}
                  className="pr-12"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-ink-3 hover:bg-sunken hover:text-ink"
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                >
                  {showPassword ? <EyeSlashIcon size={18} /> : <EyeIcon size={18} />}
                </button>
              </div>
            </Field>

            {error && (
              <p role="alert" className="rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" disabled={isSubmitting} className="mt-2 w-full">
              {isSubmitting ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
              {!isSubmitting && <ArrowRightIcon size={16} weight="bold" />}
            </Button>
          </form>

          {import.meta.env.DEV && (
            <p className="mt-8 rounded-xl border border-dashed border-line-strong px-4 py-3 text-[13px] leading-relaxed text-ink-3">
              โหมดพัฒนา: ยังไม่ได้ต่อ backend — ใช้อีเมลใดก็ได้ และรหัสผ่านอย่างน้อย 4 ตัวอักษร
            </p>
          )}
        </div>
        <p className="text-center text-xs text-ink-3 lg:text-left">© {YEAR} 598 Cosmetics</p>
      </div>
    </div>
  )
}
