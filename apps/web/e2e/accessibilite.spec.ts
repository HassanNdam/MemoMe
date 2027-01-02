import { contenu, expect, noter, sansDefautAxe, test } from './outils.ts'
import { moisDuNavigateur } from './fuseau.ts'

// Les écrans remplis avec les données d'exemple (?demo), en clair puis en sombre.
const { annee, mois } = moisDuNavigateur()

const ECRANS = [
  '/',
  '/categories',
  '/categories/maison',
  '/categories/idees',
  '/categories/archives',
  '/notes/chambre',
  '/echeances',
  '/objectifs',
  '/chercher?q=peinture',
  '/argent',
  `/argent/${annee}`,
  `/argent/${annee}/${mois}`,
  '/reglages',
  '/reglages/sauvegardes',
  '/reglages/rappels',
  '/corbeille',
  '/importer',
]
// La connexion (deux étapes) est vérifiée dans compte.spec.ts, appareil non connecté.

for (const theme of ['light', 'dark'] as const) {
  test.describe(`thème ${theme === 'light' ? 'clair' : 'sombre'}`, () => {
    test.use({ colorScheme: theme })

    test('tous les écrans, sans défaut axe', async ({ page }) => {
      // 19 écrans passés à axe : près de 30 secondes à lui seul, davantage sous charge.
      test.slow()
      await page.goto('/?demo')
      for (const ecran of ECRANS) {
        await page.goto(ecran)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await sansDefautAxe(page, `${ecran} (${theme})`)
      }
    })

    test('fenêtre de catégorie, confirmation et message d’annulation', async ({ page }) => {
      await page.goto('/')
      await contenu(page).getByRole('button', { name: 'Nouvelle catégorie' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await sansDefautAxe(page, 'fenêtre Nouvelle catégorie')
      await page.getByRole('dialog').getByLabel('Nom').press('Enter')
      await expect(page.getByText('Une catégorie a besoin d’un nom.')).toBeVisible()
      await sansDefautAxe(page, 'fenêtre avec erreur')
      await page.keyboard.press('Escape')

      await noter(page, 'Une note à jeter')
      await page.getByRole('region', { name: 'Modifiées récemment' }).getByRole('link').click()
      await page.getByRole('button', { name: 'Supprimer la note' }).click()
      await expect(page.getByRole('button', { name: 'Annuler' })).toBeVisible()
      await sansDefautAxe(page, 'message Annuler')
    })

    test('saisie d’un mois, correction d’une ligne et budget', async ({ page }) => {
      // Par l'appli, sans calculer de date : le mois en cours est celui du navigateur.
      await page.goto('/argent?demo')
      await contenu(page).getByRole('link', { name: 'Ajouter une dépense' }).click()
      const champ = page.getByRole('textbox', { name: 'Nouvelle ligne de budget' })
      await champ.fill('Zizou:25k\nT:10\nCursor:\npas compris')
      await champ.press('Enter')
      await expect(page.getByText(/Une ligne non comprise est restée/)).toBeVisible()
      await sansDefautAxe(page, 'saisie avec ligne non comprise')

      await page.getByRole('button', { name: /^Zizou/ }).click()
      const fenetre = page.getByRole('dialog', { name: 'Corriger la ligne' })
      await fenetre.getByLabel('Montant').fill('rien')
      await fenetre.getByRole('button', { name: 'Enregistrer' }).click()
      await expect(fenetre.getByText(/Écris un montant/)).toBeVisible()
      await sansDefautAxe(page, 'fenêtre Corriger la ligne avec erreur')
      await page.keyboard.press('Escape')

      await page.getByRole('link', { name: /^Retour au budget/ }).click()
      await page.getByRole('button', { name: 'Modifier le budget' }).click()
      await expect(page.getByLabel('Vie courante')).toBeVisible()
      await sansDefautAxe(page, 'montants prévus du budget')
    })
  })
}
