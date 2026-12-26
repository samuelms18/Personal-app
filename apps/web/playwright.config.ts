import { defineConfig } from '@playwright/test'

// Runs the production build against local Supabase. Needs an empty database: `pnpm db:reset` first.
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 7_000 },
  forbidOnly: !!process.env.CI,
  use: { baseURL: 'http://127.0.0.1:5173', actionTimeout: 7_000 },
  webServer: {
    command: 'pnpm build && pnpm preview',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: false,
  },
})
