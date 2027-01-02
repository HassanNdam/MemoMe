import { accueil, contenu, creerCategorie, expect, noter, sansDefautAxe, test } from './outils.ts'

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
  const categories = page
    .getByRole('region', { name: 'Catégories' })
    .getByRole('link')
    .filter({ hasNotText: /^Modifier$/ })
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

test('l’écran des catégories : renommer, créer et supprimer sans le quitter', async ({ page }) => {
  await creerCategorie(page, 'Voyages')
  await accueil(page)
  await page
    .getByRole('region', { name: 'Catégories' })
    .getByRole('link', { name: 'Modifier' })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: 'Catégories' })).toBeVisible()
  await sansDefautAxe(page, 'écran Catégories')

  await contenu(page)
    .getByRole('button', { name: /^Voyages/ })
    .click()
  const fenetre = page.getByRole('dialog', { name: 'Modifier la catégorie' })
  await fenetre.getByLabel('Nom').fill('Voyages & week-ends')
  await fenetre.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(contenu(page).getByRole('button', { name: /^Voyages & week-ends/ })).toBeVisible()

  await contenu(page).getByRole('button', { name: 'Nouvelle' }).click()
  const nouvelle = page.getByRole('dialog', { name: 'Nouvelle catégorie' })
  await nouvelle.getByLabel('Nom').fill('Jardin')
  await nouvelle.getByRole('button', { name: 'Créer' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Catégories' })).toBeVisible()
  await expect(contenu(page).getByRole('button', { name: /^Jardin/ })).toBeVisible()

  await contenu(page)
    .getByRole('button', { name: /^Voyages & week-ends/ })
    .click()
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click()
  await page
    .getByRole('dialog', { name: 'Supprimer « Voyages & week-ends » ?' })
    .getByRole('button', { name: 'Supprimer la catégorie' })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: 'Catégories' })).toBeVisible()
  await expect(contenu(page).getByRole('button', { name: /^Voyages/ })).toHaveCount(0)
})

test('les réglages, et le menu sur ordinateur, mènent aux catégories', async ({
  page,
  isMobile,
}) => {
  await page.goto('/reglages')
  await contenu(page)
    .getByRole('link', { name: /Tes catégories/ })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: 'Catégories' })).toBeVisible()
  if (isMobile) return
  await accueil(page)
  await page.getByRole('link', { name: 'Modifier les catégories' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Catégories' })).toBeVisible()
})

test('sur l’écran d’une catégorie, le bouton Modifier se voit', async ({ page }) => {
  await creerCategorie(page, 'Santé')
  await expect(page.getByRole('button', { name: 'Modifier la catégorie' })).toHaveText('Modifier')
})

test('le nom se change au clic sur le titre, comme celui d’une note', async ({ page }) => {
  await creerCategorie(page, 'Voyages')
  const nom = page.getByRole('textbox', { name: 'Nom de la catégorie' })
  await expect(nom).toHaveValue('Voyages')
  await nom.click()
  await nom.fill('Voyages & week-ends')
  await nom.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Voyages & week-ends' })).toBeAttached()

  // Enregistré sur l'appareil : le nom tient au rechargement et se voit dans l'accueil.
  await page.reload()
  await expect(nom).toHaveValue('Voyages & week-ends')
  await accueil(page)
  await expect(
    page
      .getByRole('region', { name: 'Catégories' })
      .getByRole('link', { name: /Voyages & week-ends/ }),
  ).toBeVisible()
})

test('un nom vide ou déjà pris est refusé, Échap rend le nom d’avant', async ({ page }) => {
  await creerCategorie(page, 'Voyages')
  await creerCategorie(page, 'Santé')
  const nom = page.getByRole('textbox', { name: 'Nom de la catégorie' })

  await nom.fill('voyages')
  await expect(page.getByRole('alert')).toContainText('Une catégorie porte déjà ce nom.')
  await expect(nom).toHaveAttribute('aria-invalid', 'true')
  await nom.press('Tab')
  await expect(nom).toHaveValue('Santé')

  await nom.fill('')
  await expect(page.getByRole('alert')).toContainText('Une catégorie a besoin d’un nom.')
  await nom.press('Tab')
  await expect(nom).toHaveValue('Santé')

  // Enregistré pendant la frappe, puis Échap : le nom d'avant revient, partout.
  await nom.fill('Santé & sport')
  await expect(page.getByRole('heading', { level: 1, name: 'Santé & sport' })).toBeAttached()
  await nom.press('Escape')
  await expect(nom).toHaveValue('Santé')
  await expect(page.getByRole('heading', { level: 1, name: 'Santé' })).toBeAttached()
})
