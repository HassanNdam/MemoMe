import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// En développement, Vite (http://localhost:5173) passe les appels /api (et la documentation
// /docs) à Laravel servi par Laragon.
const API_LOCALE = process.env.MEMOME_API ?? 'http://memome.localhost'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'MemoMe',
        short_name: 'MemoMe',
        description: 'Mes notes, mes projets et mon budget, au même endroit.',
        lang: 'fr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#F4F3EF',
        theme_color: '#F4F3EF',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // L'API, sa documentation et la page de santé de Laravel ne passent jamais par l'appli.
        navigateFallbackDenylist: [/^\/api\//, /^\/docs\//, /^\/up$/],
        // Les notifications du matin (public/notifications-sw.js).
        importScripts: ['notifications-sw.js'],
      },
    }),
  ],
  build: {
    // React, le routeur et Dexie (IndexedDB) : environ 160 Ko compressés, en un seul fichier
    // mis en cache par le service worker. Découper ne ferait gagner rien de visible.
    chunkSizeWarningLimit: 600,
  },
  server: {
    proxy: {
      '/api': { target: API_LOCALE, changeOrigin: true },
      '/docs': { target: API_LOCALE, changeOrigin: true },
    },
  },
  test: {
    environment: 'happy-dom',
    // Les parcours dans e2e/ sont pour Playwright.
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
