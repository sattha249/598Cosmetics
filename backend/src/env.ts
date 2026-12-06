import { existsSync } from 'node:fs'
import { z } from 'zod'

// Local development reads .env; on the host the variables are set in its dashboard.
if (process.env.NODE_ENV !== 'test' && existsSync('.env')) process.loadEnvFile('.env')

const list = z
  .string()
  .default('')
  .transform((s) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
  )

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGIN: list,
  CLOUDINARY_URL: z
    .string()
    .optional()
    .transform((v) => v?.trim() || undefined),
  CLOUDINARY_FOLDER: z.string().default('598cosmetics/products'),
  UPLOAD_DIR: z.string().default('uploads'),
  /** Number of proxies in front of the app (Render: 1). Used for the client IP in rate limiting. */
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
})

export type Env = z.infer<typeof schema>

const parsed = schema.safeParse(process.env)
if (!parsed.success) {
  console.error('Invalid environment:\n' + z.prettifyError(parsed.error))
  process.exit(1)
}

export const env: Env = parsed.data
export const isProduction = env.NODE_ENV === 'production'
