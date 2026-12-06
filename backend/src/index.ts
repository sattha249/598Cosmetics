import { createApp } from './app.js'
import { prisma } from './db.js'
import { env } from './env.js'

const app = createApp()
const server = app.listen(env.PORT, () => {
  console.log(`598 API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`)
})

function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`)
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0))
  })
  setTimeout(() => process.exit(1), 10_000).unref()
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
