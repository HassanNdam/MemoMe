import { expect, test } from '@playwright/test'
import { contenu, noter, sansDefautAxe } from './outils.ts'

// Les écrans remplis avec les données d'exemple (?demo), en clair puis en sombre.
const maintenant = new Date()
const annee = maintenant.getFullYear()
const mois = String(maintenant.getMonth() + 1).padStart(2, '0')

const ECRANS = [
  '/',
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
  '/corbeille',
  '/importer',
  '/connexion',
]

for (const theme of ['light', 'dark'] as const) {
  test.describe(`thème ${theme === 'light' ? 'clair' : 'sombre'}`, () => {
    test.use({ colorScheme: theme })

    test('tous les écrans, sans défaut axe', async ({ page }) => {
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
  })
}
