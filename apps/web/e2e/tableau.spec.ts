import { expect, test } from '@playwright/test'
import { accueil, contenu, creerCategorie, noter } from './outils.ts'

test.describe('le tableau façon Trello', () => {
  test.beforeEach(async ({ page }) => {
    await creerCategorie(page, 'Projets tech', 'Tableau')
    await accueil(page)
    await noter(page, 'Refaire le site #projets')
    await expect(page.getByText('Ajoutée dans Projets tech')).toBeVisible()
    await noter(page, 'Sauvegarder le serveur #projets')
    await expect(page.getByText('Ajoutée dans Projets tech')).toBeVisible()
    await contenu(page)
      .getByRole('link', { name: /^Projets tech/ })
      .click()
  })

  test('sur ordinateur, on glisse une carte d’une colonne à l’autre', async ({ page }, info) => {
    test.skip(info.project.name !== 'ordi', 'Le glisser-déposer est pour la souris.')
    const afaire = page.getByRole('region', { name: /^À faire/ })
    const encours = page.getByRole('region', { name: /^En cours/ })
    await expect(afaire).toHaveAccessibleName('À faire : 2')
    await afaire.getByRole('link', { name: /Refaire le site/ }).dragTo(encours)
    await expect(encours).toHaveAccessibleName('En cours : 1')
    await expect(encours.getByRole('link', { name: /Refaire le site/ })).toContainText('En cours')

    await page.reload()
    await expect(page.getByRole('region', { name: /^En cours/ })).toHaveAccessibleName(
      'En cours : 1',
    )
  })

  test('partout, le statut se change aussi dans la note', async ({ page }) => {
    await page
      .getByRole('region', { name: /^À faire/ })
      .getByRole('link', { name: /Refaire/ })
      .click()
    await page.getByRole('group', { name: 'Statut' }).getByRole('button', { name: 'Fait' }).click()
    await expect(page.locator('[data-enregistrement]')).toHaveText('Enregistré')
    await page.getByRole('button', { name: 'Retour' }).click()
    await expect(page.getByRole('region', { name: /^Fait/ })).toHaveAccessibleName('Fait : 1')
  })
})
