import { defineConfig, devices } from '@playwright/test'
import { FUSEAU } from './e2e/fuseau.ts'

// Les parcours tournent sur l'appli compilée (vite preview), comme en production.
// En CI, la compilation est faite juste avant ; en local, elle est relancée ici.
const PORT = 4174
const CI = !!process.env.CI
const servir = `pnpm exec vite preview --port ${PORT} --strictPort`

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'fr-FR',
    timezoneId: FUSEAU,
    // Le service worker garderait l'ancienne version d'un essai à l'autre.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'ordi', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: CI ? servir : `pnpm exec vite build && ${servir}`,
    port: PORT,
    reuseExistingServer: !CI,
    timeout: 120_000,
  },
})
