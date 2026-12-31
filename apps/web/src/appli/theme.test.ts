import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { appliquerTheme, choisirTheme, CLE_THEME, lireTheme, themeEffectif } from './theme.ts'

function metas() {
  document.head.innerHTML = `
    <meta name="theme-color" content="#F4F3EF" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#121211" media="(prefers-color-scheme: dark)">`
  return [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')]
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  delete document.documentElement.dataset.theme
})

describe('thème', () => {
  it('suit l’appareil par défaut', () => {
    expect(lireTheme()).toBe('auto')
    appliquerTheme()
    expect(document.documentElement.dataset.theme).toBeUndefined()
  })

  it('garde un thème choisi et le pose sur <html>', () => {
    choisirTheme('dark')
    expect(localStorage.getItem(CLE_THEME)).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(themeEffectif()).toBe('dark')
  })

  it('revient à « comme l’appareil » en oubliant le choix', () => {
    choisirTheme('light')
    choisirTheme('auto')
    expect(localStorage.getItem(CLE_THEME)).toBeNull()
    expect(document.documentElement.dataset.theme).toBeUndefined()
  })

  it('ignore une valeur inconnue', () => {
    localStorage.setItem(CLE_THEME, 'violet')
    expect(lireTheme()).toBe('auto')
  })

  it('colore la barre d’état selon le thème, et rend la main à l’appareil en automatique', () => {
    const [clair, sombre] = metas()
    choisirTheme('dark')
    expect([clair.content, sombre.content]).toEqual(['#121211', '#121211'])
    expect(clair.getAttribute('media')).toBe('')
    choisirTheme('auto')
    expect([clair.content, sombre.content]).toEqual(['#F4F3EF', '#121211'])
    expect(clair.getAttribute('media')).toBe('(prefers-color-scheme: light)')
  })
})
