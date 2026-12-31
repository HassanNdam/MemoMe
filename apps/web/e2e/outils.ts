import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

/** Les règles WCAG 2.2 niveau AA, celles du cadrage. */
const NORMES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/** Aucun défaut d'accessibilité détecté par axe sur la page telle qu'elle est. */
export async function sansDefautAxe(page: Page, ou: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(NORMES).analyze()
  const lisibles = violations.map(
    (v) => `${v.id} (${v.impact}) : ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
  )
  expect(lisibles, `axe sur ${ou}`).toEqual([])
}

/** La saisie rapide de l'accueil. */
export async function noter(page: Page, texte: string) {
  const champ = page.getByRole('textbox', { name: 'Noter quelque chose' })
  await champ.fill(texte)
  await champ.press('Enter')
}

/** Le contenu de l'écran, sans le menu (qui répète certains boutons sur ordinateur). */
export const contenu = (page: Page) => page.locator('#contenu')

/** Attend que l'éditeur ait tout enregistré. */
export async function enregistre(page: Page) {
  await expect(page.locator('[data-enregistrement]')).toHaveText('Enregistré')
}

/**
 * Retour à l'accueil par le logo, sans recharger la page : un rechargement juste après une
 * action couperait l'écriture dans IndexedDB, qu'on ne teste pas ici.
 */
export async function accueil(page: Page) {
  if (page.url() === 'about:blank') await page.goto('/')
  else await page.getByRole('link', { name: 'MemoMe, accueil' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible()
}

/** Crée une catégorie depuis l'accueil et attend son écran. */
export async function creerCategorie(
  page: Page,
  nom: string,
  vue: 'Liste' | 'Tableau' = 'Tableau',
) {
  await accueil(page)
  await contenu(page).getByRole('button', { name: 'Nouvelle catégorie' }).click()
  const fenetre = page.getByRole('dialog', { name: 'Nouvelle catégorie' })
  await fenetre.getByLabel('Nom').fill(nom)
  await fenetre.getByRole('button', { name: vue, exact: true }).click()
  await fenetre.getByRole('button', { name: 'Créer' }).click()
  await expect(page.getByRole('heading', { level: 1, name: nom })).toBeVisible()
}
