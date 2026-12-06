import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // One in-memory PGlite Postgres for the whole run (started in global-setup)
    globalSetup: ['./test/global-setup.ts'],
    setupFiles: ['./test/setup.ts'],
    // Test files share that database, so run them one after another
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
})
