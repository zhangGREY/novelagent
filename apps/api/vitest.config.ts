import path from 'node:path'
import { defineConfig } from 'vitest/config'

process.env.DATABASE_URL ||= 'file:' + path.resolve(__dirname, '../../prisma/dev.db').replace(/\\/g, '/')
process.env.APP_ENV ||= 'test'

export default defineConfig({
  test: {
    environment: 'node',
    hookTimeout: 120000,
    testTimeout: 300000,
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
    fileParallelism: false,
  },
})
