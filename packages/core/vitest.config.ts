import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Le jeu de test local des vraies dépenses (pnpm jeu-de-test), hors Git : voir src/donnees-reelles.test.ts
const jeuDeTest = fileURLToPath(
  new URL('../../donnees/jeu-de-test/depenses.json', import.meta.url),
).replaceAll('\\', '/')

// Les sauvegardes du prototype (notes, archives), copiées au même endroit : voir l'import réel.
const exportsPrototype = jeuDeTest.replace(/depenses\.json$/, 'prototype-')

export default defineConfig({
  define: {
    __JEU_DE_TEST__: JSON.stringify(jeuDeTest),
    __EXPORTS_PROTOTYPE__: JSON.stringify(exportsPrototype),
  },
  test: {
    coverage: {
      // Le cœur doit rester couvert à 95 % au moins (ADR-0004) : la CI échoue en dessous.
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/index.ts', 'src/domaine/types.ts'],
      reporter: ['text'],
      thresholds: { lines: 95, statements: 95, functions: 95, branches: 95 },
    },
  },
})
