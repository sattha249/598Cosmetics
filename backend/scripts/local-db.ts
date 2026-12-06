/**
 * Local Postgres for development, with no install: PGlite (Postgres compiled
 * to WASM) behind a socket server that speaks the normal Postgres protocol.
 * Data is kept in ./.pglite between runs.
 *
 *   npm run db:local          # keep this running in its own terminal
 *
 * PGlite runs one query at a time, so the app uses a pool of 1 locally
 * (DATABASE_POOL_MAX=1). Production uses a real Postgres (Neon).
 */
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'

const port = Number(process.env.PGLITE_PORT ?? 5433)
const dataDir = process.env.PGLITE_DIR ?? './.pglite'

const db = await PGlite.create({ dataDir })
const server = new PGLiteSocketServer({ db, port, host: '127.0.0.1', maxConnections: 8 })
await server.start()
console.log(`PGlite listening on 127.0.0.1:${port} (data: ${dataDir})`)
console.log(`DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:${port}/postgres?sslmode=disable`)

async function shutdown() {
  await server.stop()
  await db.close()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
