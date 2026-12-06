/**
 * One in-memory Postgres (PGlite) for the whole test run, with the real
 * migrations applied, reachable over the normal Postgres protocol.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import type { TestProject } from 'vitest/node'

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string
  }
}

export default async function setup(project: TestProject) {
  const db = await PGlite.create()
  const migrations = readdirSync('prisma/migrations')
    .filter((d) => /^\d/.test(d))
    .sort()
  for (const dir of migrations) await db.exec(readFileSync(`prisma/migrations/${dir}/migration.sql`, 'utf8'))

  const server = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1', maxConnections: 10 })
  await server.start()
  const port = server.getServerConn().split(':').pop()
  project.provide('databaseUrl', `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?sslmode=disable`)

  return async () => {
    await server.stop()
    await db.close()
  }
}
