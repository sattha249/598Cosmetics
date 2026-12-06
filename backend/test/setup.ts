import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, inject } from 'vitest'

// Runs before each test file is imported, so src/env.ts sees these values
process.env.NODE_ENV = 'test'
process.env.DATABASE_URL = inject('databaseUrl')
process.env.DATABASE_POOL_MAX = '1'
process.env.JWT_SECRET = 'test-only-secret-that-is-long-enough-123'
process.env.CORS_ORIGIN = 'http://localhost:5199'
process.env.CLOUDINARY_URL = ''
process.env.UPLOAD_DIR = mkdtempSync(path.join(tmpdir(), '598-uploads-'))

afterAll(async () => {
  const { prisma } = await import('../src/db.js')
  await prisma.$disconnect()
})
