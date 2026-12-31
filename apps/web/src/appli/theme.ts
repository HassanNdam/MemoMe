import { useSyncExternalStore } from 'react'

/** Le thème choisi dans les réglages. « auto » suit l'appareil, et change avec lui. */
export type Theme = 'auto' | 'light' | 'dark'

export const CLE_THEME = 'memome-theme'
const COULEUR_BARRE = { light: '#F4F3EF', dark: '#121211' } as const

const abonnes = new Set<() => void>()
const sombre = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches

export function lireTheme(): Theme {
  try {
    const t = localStorage.getItem(CLE_THEME)
    return t === 'light' || t === 'dark' ? t : 'auto'
  } catch {
    return 'auto'
  }
}

/** Le thème réellement affiché, une fois « auto » résolu. */
export const themeEffectif = (t: Theme = lireTheme()): 'light' | 'dark' =>
  t === 'auto' ? (sombre() ? 'dark' : 'light') : t

/**
 * Pose le thème sur <html> (data-theme, que lisent les jetons) et la couleur de la barre d'état.
 * Le même code tourne dans index.html avant le premier rendu : pas d'éclair blanc en mode sombre.
 */
export function appliquerTheme(t: Theme = lireTheme()) {
  const racine = document.documentElement
  if (t === 'auto') delete racine.dataset.theme
  else racine.dataset.theme = t
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    // La requête d'origine (clair ou sombre) est gardée de côté pour revenir à « comme l'appareil ».
    const media = meta.dataset.media ?? meta.getAttribute('media') ?? ''
    meta.dataset.media = media
    if (t === 'auto') {
      meta.setAttribute('media', media)
      meta.setAttribute(
        'content',
        media.includes('dark') ? COULEUR_BARRE.dark : COULEUR_BARRE.light,
      )
    } else {
      meta.setAttribute('media', '')
      meta.setAttribute('content', COULEUR_BARRE[t])
    }
  }
}

export function choisirTheme(t: Theme) {
  try {
    if (t === 'auto') localStorage.removeItem(CLE_THEME)
    else localStorage.setItem(CLE_THEME, t)
  } catch {
    /* navigation privée : le choix vaut pour cette visite */
  }
  appliquerTheme(t)
  abonnes.forEach((f) => f())
}

function sAbonner(f: () => void) {
  abonnes.add(f)
  const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null
  mq?.addEventListener('change', f)
  const surStockage = (e: StorageEvent) => {
    // Un autre onglet a changé le thème.
    if (e.key === CLE_THEME) {
      appliquerTheme()
      f()
    }
  }
  addEventListener('storage', surStockage)
  return () => {
    abonnes.delete(f)
    mq?.removeEventListener('change', f)
    removeEventListener('storage', surStockage)
  }
}

/** Le thème choisi, le thème affiché et de quoi en changer. */
export function useTheme() {
  const choisi = useSyncExternalStore(sAbonner, lireTheme, () => 'auto' as Theme)
  const affiche = useSyncExternalStore(
    sAbonner,
    () => themeEffectif(choisi),
    () => 'light' as const,
  )
  return { choisi, affiche, choisir: choisirTheme }
}
