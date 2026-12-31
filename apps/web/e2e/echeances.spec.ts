import { expect, test, type Page } from '@playwright/test'
import { contenu, enregistre, noter } from './outils.ts'

/** Une note neuve, avec son échéance posée dans l'éditeur. */
async function noteDatee(page: Page, titre: string, echeance: string) {
  await page.getByRole('link', { name: 'MemoMe, accueil' }).click()
  await contenu(page).getByRole('button', { name: 'Nouvelle note' }).click()
  await page.getByRole('textbox', { name: 'Titre' }).fill(titre)
  await page.getByLabel('Échéance').fill(echeance)
  await enregistre(page)
  await page.getByRole('button', { name: 'Retour' }).click()
}

const aller = (page: Page, ecran: string) =>
  page
    .getByRole('navigation', { name: 'Navigation principale' })
    .getByRole('link', { name: ecran })
    .click()

test('les échéances se rangent par période et suivent les notes', async ({ page }) => {
  await page.goto('/')
  await noter(page, 'Appeler le garage @demain')
  await expect(page.getByText('Ajoutée dans Notes rapides')).toBeVisible()
  await noteDatee(page, 'Renvoyer le dossier', '2020-03-01')
  await noteDatee(page, 'Préparer le voyage', '2099-06-15')

  await aller(page, 'Échéances')
  await expect(page.getByRole('heading', { level: 1, name: 'Échéances' })).toBeVisible()
  const retard = page.getByRole('region', { name: 'En retard' })
  const semaine = page.getByRole('region', { name: 'Cette semaine' })
  const plusTard = page.getByRole('region', { name: 'Plus tard' })
  await expect(retard.getByRole('link', { name: /Renvoyer le dossier/ })).toContainText('mars 2020')
  await expect(semaine.getByRole('link', { name: /Appeler le garage/ })).toContainText('Demain')
  await expect(plusTard.getByRole('link', { name: /Préparer le voyage/ })).toBeVisible()

  // Une note faite quitte les échéances.
  await retard.getByRole('link', { name: /Renvoyer le dossier/ }).click()
  await page.getByRole('group', { name: 'Statut' }).getByRole('button', { name: 'Fait' }).click()
  await enregistre(page)
  await page.getByRole('button', { name: 'Retour' }).click()
  await expect(page.getByRole('region', { name: 'En retard' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Cette semaine' })).toBeVisible()
})

test('les objectifs montrent l’avancement par les cases', async ({ page }) => {
  await page.goto('/')
  await contenu(page).getByRole('button', { name: 'Nouvelle note' }).click()
  await page.getByRole('textbox', { name: 'Titre' }).fill('Passer le permis')
  const ajout = page.getByPlaceholder('Ajouter une case à cocher')
  for (const c of ['Code', 'Conduite', 'Examen']) {
    await ajout.fill(c)
    await ajout.press('Enter')
  }
  await page.getByRole('checkbox', { name: 'Fait : Code' }).check()
  await page.getByRole('button', { name: 'Objectif de l’année' }).click()
  await enregistre(page)
  await page.getByRole('button', { name: 'Retour' }).click()

  await page.goto('/objectifs')
  await expect(page.getByText('Les notes marquées d’une étoile. 0 sur 1 faits.')).toBeVisible()
  await expect(page.getByRole('link', { name: /Passer le permis/ })).toContainText('1 sur 3')
})
