import { expect, test } from '@playwright/test'
import { contenu, creerCategorie, noter } from './outils.ts'

// Une écriture encore en file quand la page se recharge ou se ferme ne doit pas se perdre :
// le journal des écritures la remet dans la base au démarrage suivant.

test('plusieurs changements puis rechargement aussitôt : le dernier reste', async ({ page }) => {
  await creerCategorie(page, 'Maison', 'Liste')
  await page.evaluate(() => {
    const bouton = (t: string) =>
      [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === t)!
    bouton('Tableau').click()
    bouton('Liste').click()
    bouton('Tableau').click()
    location.reload()
  })
  await page.waitForLoadState()
  await expect(
    page.getByRole('group', { name: 'Affichage' }).getByRole('button', { name: 'Tableau' }),
  ).toHaveAttribute('aria-pressed', 'true')
})

test('une frappe juste avant de quitter n’est pas perdue', async ({ page }) => {
  await page.goto('/')
  await contenu(page).getByRole('button', { name: 'Nouvelle note' }).click()
  await page.getByRole('textbox', { name: 'Titre' }).fill('Écrite à la dernière seconde')
  // Sans attendre « Enregistré » : la demi-seconde de la frappe n'est pas écoulée.
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Titre' })).toHaveValue(
    'Écrite à la dernière seconde',
  )
})

test('une saisie rapide suivie d’un rechargement reste', async ({ page }) => {
  await page.goto('/')
  await noter(page, 'Rappeler la banque')
  await page.reload()
  await expect(
    page.getByRole('region', { name: 'Modifiées récemment' }).getByRole('link', {
      name: /Rappeler la banque/,
    }),
  ).toBeVisible()
})
