import { existsSync } from 'node:fs'
import { defineConfig } from 'prisma/config'

// Local dev reads .env; on Render the variables come from the dashboard
if (existsSync('.env')) process.loadEnvFile('.env')

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
})
