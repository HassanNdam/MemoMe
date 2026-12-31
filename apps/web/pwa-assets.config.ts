import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Icônes de l'appli installée, tirées du logo : « pnpm --filter @memome/web icones ».
// Fond de l'écran d'accueil iPhone et des icônes masquables : la couleur de fond de MemoMe.
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#F4F3EF' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#F4F3EF' } },
  },
  images: ['public/favicon.svg'],
})
