import path from 'node:path'
import { defineConfig, mergeConfig } from 'vitest/config'
import base from './vitest.config'

/**
 * `npm run scene:audit` only. Picks up src/audit/*.audit.ts (never matched by
 * the normal `vitest run`) and adds the WebGL/cozy-environment mocks from
 * src/audit/audit-setup.ts. One file per process: scripts/scene-audit.mjs
 * runs shards as separate processes.
 */
export default mergeConfig(base, defineConfig({
  test: {
    include: ['src/audit/**/*.audit.ts'],
    environment: 'jsdom',
    setupFiles: [path.resolve(import.meta.dirname, './src/audit/audit-setup.ts')],
    maxWorkers: 1,
    minWorkers: 1,
    testTimeout: 600_000,
    hookTimeout: 120_000,
  },
}))
