import AxeBuilder from '@axe-core/playwright'
import {
  test as base,
  expect,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test'
import { FUSEAU } from './fuseau.ts'
import { ServeurFactice } from './serveur-factice.ts'

export { expect }

/**
 * Chaque parcours tourne contre un serveur MemoMe factice (serveur-factice.ts), branché sur
 * /api/v1 : l'appli compilée est verrouillée tant que l'appareil n'est pas connecté, et
 * synchronise tout ce qu'on y écrit. Par défaut, l'appareil est déjà connecté.
 */
export const test = base.extend<{ connecte: boolean; serveur: ServeurFactice }>({
  connecte: [true, { option: true }],
  serveur: [
    async ({ context, connecte }, use) => {
      const serveur = new ServeurFactice()
      await brancher(context, serveur, connecte)
      await use(serveur)
    },
    { auto: true },
  ],
})

/**
 * Branche un contexte de navigateur (un appareil) sur le serveur factice. Connecté, l'appareil
 * reçoit une session dès son premier chargement, une seule fois : une déconnexion tient.
 */
export async function brancher(context: BrowserContext, serveur: ServeurFactice, connecte = true) {
  await context.route('**/api/v1/**', async (route) => {
    if (serveur.horsLigne) return route.abort('internetdisconnected')
    const requete = route.request()
    const brut = requete.postData()
    const jeton = requete.headers().authorization?.replace('Bearer ', '') ?? null
    const r = serveur.traiter(
      requete.method(),
      requete.url(),
      brut ? JSON.parse(brut) : undefined,
      jeton,
    )
    await route.fulfill({
      status: r.statut,
      contentType: 'application/json',
      body: r.corps === null ? '' : JSON.stringify(r.corps),
    })
  })
  if (!connecte) return
  const { jeton, id } = serveur.connecter('Navigateur de test')
  const session = JSON.stringify({
    jeton,
    email: serveur.email,
    appareilId: id,
    appareil: 'Navigateur de test',
  })
  await context.addInitScript((s) => {
    if (sessionStorage.getItem('memome-test-session')) return
    sessionStorage.setItem('memome-test-session', '1')
    localStorage.setItem('memome-session', s)
  }, session)
}

/** Un deuxième appareil (l'iPhone), branché sur le même serveur et déjà connecté. */
export async function autreAppareil(
  browser: Browser,
  serveur: ServeurFactice,
  baseURL: string | undefined,
): Promise<{ contexte: BrowserContext; page: Page }> {
  const contexte = await browser.newContext({
    baseURL,
    locale: 'fr-FR',
    timezoneId: FUSEAU,
    serviceWorkers: 'block',
  })
  await brancher(contexte, serveur)
  return { contexte, page: await contexte.newPage() }
}

/** Attend que tout soit parti au serveur : l'état court de la coquille dit « Enregistré ». */
export async function synchronise(page: Page) {
  await expect(
    page.getByTitle('Enregistré dans ton compte, sur tous tes appareils').first(),
  ).toBeAttached({ timeout: 10_000 })
}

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
