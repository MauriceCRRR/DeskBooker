import { defineConfig, devices } from '@playwright/test'

// E2E testi tečejo proti aplikaciji, ki jo zažene `docker compose up`.
export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  workers: 1,
  forbidOnly: true,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:5173',
    ...devices['Desktop Chrome'],
    // Posnetek in sled shranimo samo, ko test pade.
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
})
