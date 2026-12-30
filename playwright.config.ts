import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

// Utilise un Chromium déjà présent s'il existe, sinon celui de « npx playwright install chromium ».
const local = '/opt/pw-browsers/chromium'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    locale: 'fr-FR',
    launchOptions: existsSync(local) ? { executablePath: local } : {},
  },
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    port: 4173,
    reuseExistingServer: !process.env.CI,
  },
})
