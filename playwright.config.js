import { defineConfig, devices } from '@playwright/test'

const gpu = { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 1, // one browser at a time, so the speed test is fair and small laptops cope
  timeout: 30000,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', channel: 'chromium', launchOptions: gpu },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chromium', launchOptions: gpu, deviceScaleFactor: 1 } },
  ],
  webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true },
})
