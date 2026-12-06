import { PrismaPg } from '@prisma/adapter-pg'
import { env } from './env.js'
import { PrismaClient, type Prisma } from './generated/prisma/client.js'

export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL, max: env.DATABASE_POOL_MAX }),
})

/** The client passed to prisma.$transaction(async (tx) => …) */
export type Tx = Prisma.TransactionClient
