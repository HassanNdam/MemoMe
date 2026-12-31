// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/*
 * Contrastes de la charte (WCAG 2.2, niveau AA) : chaque couple texte / fond utilisé par les écrans
 * doit atteindre 4,5:1, en clair et en sombre. Un jeton modifié qui casse la lisibilité fait échouer la CI.
 */

// Vitest vide les imports CSS : on lit le fichier lui-même (les tests tournent depuis apps/web).
const css = readFileSync(join(process.cwd(), 'src/styles/jetons.css'), 'utf8')

function bloc(debut: string): Record<string, string> {
  const i = css.indexOf(debut)
  const corps = css.slice(css.indexOf('{', i + debut.length - 1) + 1, css.indexOf('}', i))
  return Object.fromEntries(
    [...corps.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]),
  )
}

const clair = bloc(':root {')
const sombre = { ...clair, ...bloc(":root[data-theme='dark'] {") }

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contraste(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

/** [texte, fond] : ce que les écrans affichent vraiment. */
const COUPLES: [string, string][] = [
  ['encre', 'fond'],
  ['encre', 'surface'],
  ['encre', 'surface-2'],
  ['encre', 'accent-pale'],
  ['gris', 'fond'],
  ['gris', 'surface'],
  ['gris', 'surface-2'],
  // Le libellé gris des indicateurs, sur leur aplat de couleur.
  ['gris', 'erreur-pale'],
  ['gris', 'succes-pale'],
  ['gris', 'info-pale'],
  ['gris', 'accent-pale'],
  ['accent-texte', 'surface'],
  ['accent-texte', 'fond'],
  ['accent-texte', 'accent-pale'],
  ['sur-accent', 'accent'],
  ['sur-argent', 'argent'],
  ['sur-erreur', 'erreur'],
  ['info', 'info-pale'],
  ['succes', 'succes-pale'],
  ['erreur', 'erreur-pale'],
  ['erreur', 'surface'],
  ['succes', 'surface'],
  ['fond', 'encre'],
]

describe.each([
  ['clair', clair],
  ['sombre', sombre],
])('contrastes en %s', (_, jetons) => {
  it.each(COUPLES)('%s sur %s : 4,5:1 au moins', (texte, fond) => {
    expect(jetons[texte], `--${texte}`).toBeDefined()
    expect(jetons[fond], `--${fond}`).toBeDefined()
    expect(contraste(jetons[texte], jetons[fond])).toBeGreaterThanOrEqual(4.5)
  })
})

describe('les deux thèmes', () => {
  it('définissent les mêmes jetons de couleur en sombre, avec ou sans préférence de l’appareil', () => {
    const media = bloc(":root:not([data-theme='light']) {")
    expect(media).toEqual(bloc(":root[data-theme='dark'] {"))
  })
})
