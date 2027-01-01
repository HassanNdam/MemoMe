import type { Page } from '@playwright/test'
import { contenu, expect, test } from './outils.ts'

// Chaque test a son propre navigateur, donc sa propre base IndexedDB, vide au départ.

/** L'écran du mois en cours, par le bouton « Ajouter une dépense » d'Argent. */
async function moisEnCours(page: Page) {
  await page.goto('/argent')
  await contenu(page).getByRole('link', { name: 'Ajouter une dépense' }).click()
  const champ = page.getByRole('textbox', { name: 'Nouvelle ligne de budget' })
  await expect(champ).toBeFocused()
  return champ
}

const bloc = (page: Page, titre: string) => page.getByRole('region', { name: titre, exact: true })

test('on colle un mois, on corrige une ligne et le dictionnaire apprend', async ({ page }) => {
  const champ = await moisEnCours(page)
  await champ.fill(
    [
      'Entrée :',
      'Salaire:1800',
      'T:1800',
      'Dépenses :',
      'Zizou:25k',
      'Courses:45',
      'Cursor:',
      'à revoir plus tard',
    ].join('\n'),
  )
  await champ.press('Enter')
  await expect(page.getByText('3 lignes ajoutées, 1 non comprise')).toBeVisible()
  await expect(champ).toHaveValue('à revoir plus tard')
  await expect(page.getByText(/Une ligne non comprise est restée dans le champ/)).toBeVisible()
  await expect(page.getByText(/1 ligne de total ignorée/)).toBeVisible()
  await expect(page.getByText(/laissé de côté : Cursor/)).toBeVisible()
  await expect(bloc(page, 'Entrées').getByRole('button', { name: /Salaire/ })).toBeVisible()

  // Zizou n'est pas un mot connu : il tombe dans Vie courante. On le range dans Famille.
  await bloc(page, 'Vie courante').getByRole('button', { name: /Zizou/ }).click()
  const fenetre = page.getByRole('dialog', { name: 'Corriger la ligne' })
  await expect(fenetre.getByText('= 38,11 €')).toBeVisible()
  await fenetre.getByLabel('Classement').selectOption({ label: 'Famille & entraide' })
  await fenetre.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(
    page.getByText('Rangée dans Famille & entraide. Les prochaines « Zizou » aussi.'),
  ).toBeVisible()
  await expect(
    bloc(page, 'Famille & entraide').getByRole('button', { name: /Zizou/ }),
  ).toBeVisible()

  // La prochaine « Zizou » va directement dans Famille & entraide.
  await champ.fill('Zizou:10k')
  await champ.press('Enter')
  await expect(page.getByText('1 ligne ajoutée')).toBeVisible()
  await expect(bloc(page, 'Famille & entraide').getByRole('button', { name: /Zizou/ })).toHaveCount(
    2,
  )

  // Tout est gardé sur l'appareil, dans l'ordre de saisie.
  await page.reload()
  await expect(bloc(page, 'Famille & entraide').getByRole('button')).toHaveText([
    /Zizou.*25\s000\sFCFA.*38,11/,
    /Zizou.*10\s000\sFCFA.*15,24/,
  ])
  await expect(bloc(page, 'Vie courante').getByRole('button', { name: /Courses/ })).toBeVisible()
})

test('on corrige un montant, on supprime une ligne et on annule', async ({ page }) => {
  const champ = await moisEnCours(page)
  await champ.fill('Courses:45')
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  const courses = bloc(page, 'Vie courante').getByRole('button', { name: /Courses/ })
  await expect(courses).toContainText('45 €')

  await courses.click()
  const fenetre = page.getByRole('dialog', { name: 'Corriger la ligne' })
  await fenetre.getByLabel('Montant').fill('beaucoup')
  await fenetre.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(fenetre.getByText(/Écris un montant comme dans tes notes/)).toBeVisible()
  await fenetre.getByLabel('Montant').fill('50k')
  await expect(fenetre.getByText('= 76,22 €')).toBeVisible()
  await fenetre.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Ligne corrigée')).toBeVisible()
  await expect(courses).toContainText('76,22 €')

  await courses.click()
  await fenetre.getByRole('button', { name: 'Supprimer la ligne' }).click()
  await expect(page.getByText('Ligne supprimée')).toBeVisible()
  await expect(bloc(page, 'Vie courante')).toHaveCount(0)
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(courses).toContainText('76,22 €')
})

test('on crée le budget de l’année et on choisit le prévu', async ({ page }) => {
  await page.goto('/argent')
  await contenu(page)
    .getByRole('button', { name: /^Créer le budget \d{4}$/ })
    .click()
  await expect(page).toHaveURL(/\/argent\/\d{4}$/)
  await page.getByLabel('Logement & charges fixes').fill('743')
  await page.getByLabel('Vie courante').fill('250')
  await page.getByLabel('Épargne', { exact: true }).fill('800')
  await expect(
    page.getByText(/Total : 993\s€ de dépenses et 800\s€ d’épargne par mois/),
  ).toBeVisible()

  await page.reload()
  await expect(page.getByRole('region', { name: 'Par groupe, en moyenne par mois' })).toContainText(
    /Budget par mois : 993\s€ de dépenses et 800\s€ d’épargne\./,
  )

  // L'accueil compare le mois à ce budget.
  await page.getByRole('link', { name: 'MemoMe, accueil' }).click()
  await expect(page.getByText(/Il reste 993\s€ sur 993\s€/)).toBeVisible()
})

test('la recherche trouve les lignes et dit ce qui a été dépensé', async ({ page }) => {
  const champ = await moisEnCours(page)
  await champ.fill('Boulangerie:4,50\nBoulangerie:3\nCinéma:12')
  await champ.press('Enter')
  await expect(page.getByText('3 lignes ajoutées')).toBeVisible()

  await page
    .getByRole('navigation', { name: 'Navigation principale' })
    .getByRole('link', { name: 'Chercher' })
    .click()
  await page.getByRole('searchbox', { name: 'Chercher' }).fill('boulang')
  const resultats = page.getByRole('region', { name: 'Lignes de budget' })
  await expect(resultats).toContainText(/2 · 8\s€ dépensés/)
  await expect(resultats.getByRole('link')).toHaveCount(2)
})
