import { expect, test } from '@playwright/test'
import { accueil, contenu, enregistre, noter } from './outils.ts'

// Chaque test a son propre navigateur, donc sa propre base IndexedDB, vide au départ.

test('la saisie rapide range, date et garde la note sur l’appareil', async ({ page }) => {
  await page.goto('/')
  await noter(page, 'Appeler le garage @demain')
  await expect(page.getByText('Ajoutée dans Notes rapides')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Noter quelque chose' })).toHaveValue('')

  await page.reload()
  const recentes = page.getByRole('region', { name: 'Modifiées récemment' })
  await expect(recentes.getByRole('link', { name: /Appeler le garage/ })).toBeVisible()
  const decider = page.getByRole('region', { name: 'À décider' })
  await expect(decider.getByRole('link', { name: /Appeler le garage.*Demain/ })).toBeVisible()
})

test('une note neuve s’écrit sans bouton Enregistrer et se retrouve', async ({ page }) => {
  await page.goto('/')
  await contenu(page).getByRole('button', { name: 'Nouvelle note' }).click()
  await expect(page).toHaveURL(/\/notes\//)
  const titre = page.getByRole('textbox', { name: 'Titre' })
  await expect(titre).toBeFocused()
  await titre.fill('Repeindre la chambre')
  await page.getByRole('textbox', { name: 'Texte de la note' }).fill('Blanc cassé, deux couches.')
  const ajout = page.getByPlaceholder('Ajouter une case à cocher')
  await ajout.fill('Acheter la peinture')
  await ajout.press('Enter')
  await ajout.fill('Protéger le sol')
  await ajout.press('Enter')
  await page.getByRole('checkbox', { name: 'Fait : Acheter la peinture' }).check()
  await page
    .getByRole('group', { name: 'Statut' })
    .getByRole('button', { name: 'En cours' })
    .click()
  await page.getByRole('button', { name: 'Objectif de l’année' }).click()
  await page.getByLabel('Échéance').fill('2030-06-15')
  await enregistre(page)

  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Titre' })).toHaveValue('Repeindre la chambre')
  await expect(page.getByRole('textbox', { name: 'Texte de la note' })).toHaveValue(
    'Blanc cassé, deux couches.',
  )
  await expect(page.getByRole('checkbox', { name: 'Fait : Acheter la peinture' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Fait : Protéger le sol' })).not.toBeChecked()
  await expect(
    page.getByRole('group', { name: 'Statut' }).getByRole('button', { name: 'En cours' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Objectif de l’année' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByLabel('Échéance')).toHaveValue('2030-06-15')
})

test('une note laissée vide ne reste pas', async ({ page }) => {
  await page.goto('/')
  await contenu(page).getByRole('button', { name: 'Nouvelle note' }).click()
  await expect(page).toHaveURL(/\/notes\//)
  await page.getByRole('button', { name: 'Retour' }).click()
  await page.goto('/categories/notes')
  await expect(page.getByText('Aucune note.')).toBeVisible()
})

test('corbeille : supprimer, annuler, puis restaurer depuis les réglages', async ({ page }) => {
  await page.goto('/')
  await noter(page, 'Résilier la box')
  await page.getByRole('region', { name: 'Modifiées récemment' }).getByRole('link').click()
  await page.getByRole('button', { name: 'Supprimer la note' }).click()
  await expect(page.getByText('Note mise à la corbeille')).toBeVisible()
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(
    page.getByRole('region', { name: 'Modifiées récemment' }).getByRole('link', {
      name: /Résilier la box/,
    }),
  ).toBeVisible()

  await page.getByRole('region', { name: 'Modifiées récemment' }).getByRole('link').click()
  await page.getByRole('button', { name: 'Supprimer la note' }).click()
  await expect(page.getByText('Aucune note pour l’instant.')).toBeVisible()

  await page.getByRole('link', { name: 'Réglages' }).click()
  await page.getByRole('link', { name: /Notes supprimées/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Corbeille' })).toBeVisible()
  await expect(page.getByText(/effacée dans 30 jours/)).toBeVisible()
  await page.getByRole('button', { name: 'Restaurer « Résilier la box »' }).click()
  await expect(page.getByText('La corbeille est vide.')).toBeVisible()
  await accueil(page)
  await contenu(page)
    .getByRole('link', { name: /^Notes rapides/ })
    .click()
  await expect(
    contenu(page)
      .getByRole('link', { name: /Résilier la box/ })
      .first(),
  ).toBeVisible()
})
