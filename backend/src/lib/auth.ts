import bcrypt from 'bcryptjs'
import type { RequestHandler } from 'express'
import { jwtVerify, SignJWT } from 'jose'
import type { SessionUser } from '../contract.js'
import { prisma } from '../db.js'
import { env } from '../env.js'
import { HttpError, unauthorized } from './errors.js'
import { toSessionUser } from './mappers.js'

const key = new TextEncoder().encode(env.JWT_SECRET)
const ISSUER = '598cosmetics-api'

export const hashPassword = (password: string) => bcrypt.hash(password, 12)
export const checkPassword = (password: string, hash: string) => bcrypt.compare(password, hash)
/** Compared against when the email is unknown, so both cases take the same time */
export const DUMMY_HASH = bcrypt.hashSync('598-not-a-real-password', 12)

export function signToken(userId: number): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(userId))
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(env.JWT_EXPIRES_IN)
    .sign(key)
}

async function userIdFromToken(token: string): Promise<number | null> {
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'], issuer: ISSUER })
    const id = Number(payload.sub)
    return Number.isInteger(id) && id > 0 ? id : null
  } catch {
    return null
  }
}

/** Requires `Authorization: Bearer <token>` from an active admin; sets res.locals.user */
export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') ?? '')?.[1]
  if (!token) throw unauthorized()
  const id = await userIdFromToken(token)
  const user = id ? await prisma.adminUser.findUnique({ where: { id } }) : null
  if (!user || !user.isActive) throw unauthorized('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่')
  res.locals.user = toSessionUser(user) satisfies SessionUser
  next()
}

/**
 * Slows down password guessing: after `max` failed logins from one IP within
 * `windowMs`, further attempts get 429 until the window passes. In memory,
 * which is enough for a single small server.
 */
export function createLoginLimiter({ max = 10, windowMs = 15 * 60 * 1000 } = {}) {
  const failures = new Map<string, { count: number; resetAt: number }>()
  return {
    check(ip: string) {
      const entry = failures.get(ip)
      if (entry && entry.resetAt > Date.now() && entry.count >= max) {
        throw new HttpError(429, 'TOO_MANY_REQUESTS', 'เข้าสู่ระบบผิดหลายครั้งเกินไป กรุณารอ 15 นาทีแล้วลองใหม่')
      }
    },
    fail(ip: string) {
      const now = Date.now()
      const entry = failures.get(ip)
      if (!entry || entry.resetAt <= now) failures.set(ip, { count: 1, resetAt: now + windowMs })
      else entry.count += 1
      if (failures.size > 10_000) for (const [k, v] of failures) if (v.resetAt <= now) failures.delete(k)
    },
    clear(ip: string) {
      failures.delete(ip)
    },
  }
}
