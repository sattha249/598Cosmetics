/**
 * Creates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME,
 * or resets its password and name if it already exists. Safe to run again.
 *
 *   npm run db:seed
 */
import { prisma } from '../src/db.js'
import { hashPassword } from '../src/lib/auth.js'

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD ?? ''
const name = process.env.ADMIN_NAME?.trim() || 'ผู้ดูแลร้าน'

if (!email || !email.includes('@')) {
  console.error('Set ADMIN_EMAIL (and ADMIN_PASSWORD) first.')
  process.exit(1)
}
if (password.length < 10) {
  console.error('ADMIN_PASSWORD must be at least 10 characters.')
  process.exit(1)
}

const passwordHash = await hashPassword(password)
const user = await prisma.adminUser.upsert({
  where: { email },
  create: { email, passwordHash, name },
  update: { passwordHash, name, isActive: true },
})
console.log(`Admin ready: ${user.email} (id ${user.id})`)
await prisma.$disconnect()
