import { Router } from 'express'
import { z } from 'zod'
import type { LoginResponse, MeResponse, SessionUser } from '../contract.js'
import { prisma } from '../db.js'
import { checkPassword, createLoginLimiter, DUMMY_HASH, requireAuth, signToken } from '../lib/auth.js'
import { unauthorized } from '../lib/errors.js'
import { toSessionUser } from '../lib/mappers.js'

const loginBody = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email('อีเมลไม่ถูกต้อง')),
  password: z.string().min(1, 'กรุณากรอกรหัสผ่าน').max(200),
})

export function authRouter() {
  const router = Router()
  const limiter = createLoginLimiter()

  router.post('/login', async (req, res) => {
    const ip = req.ip ?? 'unknown'
    limiter.check(ip)
    const { email, password } = loginBody.parse(req.body)
    const user = await prisma.adminUser.findUnique({ where: { email } })
    const ok = await checkPassword(password, user?.passwordHash ?? DUMMY_HASH)
    if (!user || !ok || !user.isActive) {
      limiter.fail(ip)
      throw unauthorized('อีเมลหรือรหัสผ่านไม่ถูกต้อง')
    }
    limiter.clear(ip)
    await prisma.adminUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
    res.json({ token: await signToken(user.id), user: toSessionUser(user) } satisfies LoginResponse)
  })

  router.get('/me', requireAuth, (_req, res) => {
    res.json({ user: res.locals.user as SessionUser } satisfies MeResponse)
  })

  return router
}
