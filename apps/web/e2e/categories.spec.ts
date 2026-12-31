import { expect, test } from '@playwright/test'
import { accueil, contenu, creerCategorie, noter } from './outils.ts'

test('créer une catégorie, refuser un nom déjà pris', async ({ page }) => {
  await creerCategorie(page, 'Santé', 'Liste')
  await expect(page.getByText('Catégorie « Santé » créée')).toBeVisible()

  await accueil(page)
  await contenu(page).getByRole('button', { name: 'Nouvelle catégorie' }).click()
  const fenetre = page.getByRole('dialog', { name: 'Nouvelle catégorie' })
  await fenetre.getByLabel('Nom').fill('sante')
  await fenetre.getByLabel('Nom').press('Enter')
  await expect(fenetre.getByText('Une catégorie porte déjà ce nom.')).toBeVisible()
  await expect(fenetre.getByLabel('Nom')).toHaveAttribute('aria-invalid', 'true')
})

test('renommer, changer la couleur et la place dans le menu', async ({ page }) => {
  await creerCategorie(page, 'Voyages')
  await creerCategorie(page, 'Santé')
  await page.getByRole('button', { name: 'Modifier la catégorie' }).click()
  const fenetre = page.getByRole('dialog', { name: 'Modifier la catégorie' })
  await fenetre.getByLabel('Nom').fill('Santé & sport')
  await fenetre.getByRole('button', { name: 'Couleur 5' }).click()
  await fenetre.getByLabel('Place dans le menu').selectOption({ label: 'En premier' })
  await fenetre.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Santé & sport' })).toBeVisible()

  await accueil(page)
  const categories = page.getByRole('region', { name: 'Catégories' }).getByRole('link')
  await expect(categories.first()).toContainText('Santé & sport')
  await expect(categories.nth(1)).toContainText('Voyages')
})

test('l’affichage choisi reste celui de la catégorie', async ({ page }) => {
  await creerCategorie(page, 'Maison', 'Liste')
  const affichage = page.getByRole('group', { name: 'Affichage' })
  await affichage.getByRole('button', { name: 'Tableau' }).click()
  await page.reload()
  await expect(affichage.getByRole('button', { name: 'Tableau' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('region', { name: /^À faire/ })).toBeVisible()
})

test('supprimer une catégorie range ses notes dans Notes rapides', async ({ page }) => {
  await creerCategorie(page, 'Santé')
  await accueil(page)
  await noter(page, 'Prendre rendez-vous chez le dentiste #sante')
  await expect(page.getByText('Ajoutée dans Santé')).toBeVisible()
  await contenu(page)
    .getByRole('link', { name: /^Santé/ })
    .click()
  await page.getByRole('button', { name: 'Modifier la catégorie' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click()
  const confirmer = page.getByRole('dialog', { name: 'Supprimer « Santé » ?' })
  await expect(confirmer.getByText('Sa note ira dans Notes rapides.')).toBeVisible()
  await confirmer.getByRole('button', { name: 'Supprimer la catégorie' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Notes rapides' })).toBeVisible()
  await expect(
    page.getByText('« Santé » supprimée, 1 note rangée dans Notes rapides'),
  ).toBeVisible()
  await expect(
    contenu(page)
      .getByRole('link', { name: /dentiste/ })
      .first(),
  ).toBeVisible()
})

test('les catégories fixes ne se suppriment pas', async ({ page }) => {
  await page.goto('/categories/notes')
  await page.getByRole('button', { name: 'Modifier la catégorie' }).click()
  const fenetre = page.getByRole('dialog', { name: 'Modifier la catégorie' })
  await expect(fenetre.getByLabel('Nom')).toHaveValue('Notes rapides')
  await expect(fenetre.getByRole('button', { name: 'Supprimer' })).toHaveCount(0)
})
