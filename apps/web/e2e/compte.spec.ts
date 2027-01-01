// Sprint 5 : connexion par code, synchronisation entre appareils, hors connexion, import,
// sauvegarde et effacement. Le serveur est factice (serveur-factice.ts), l'appli est la vraie.
import { readFile } from 'node:fs/promises'
import {
  accueil,
  autreAppareil,
  contenu,
  enregistre,
  expect,
  noter,
  sansDefautAxe,
  synchronise,
  test,
} from './outils.ts'
import { CODE_FACTICE, LIEN_FACTICE } from './serveur-factice.ts'

test.describe('appareil non connecté', () => {
  test.use({ connecte: false })

  test('l’appli demande la connexion, puis ouvre l’écran demandé', async ({ page, serveur }) => {
    await page.goto('/echeances')
    await expect(page).toHaveURL(/\/connexion\?retour=%2Fecheances$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Connexion' })).toBeVisible()
    await sansDefautAxe(page, 'connexion : adresse')

    await page.getByLabel('Ton adresse e-mail').fill(serveur.email)
    await page.getByRole('button', { name: 'Recevoir mon code' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Ton code' })).toBeVisible()
    await expect(page.getByText(serveur.email)).toBeVisible()
    await sansDefautAxe(page, 'connexion : code')

    // Un code faux : le message du serveur, et le champ vidé pour retaper.
    await page.getByLabel('Code à 6 chiffres').fill('000000')
    await expect(page.getByText('Code incorrect. Encore 4 essais.')).toBeVisible()
    await sansDefautAxe(page, 'connexion : code faux')

    // Le sixième chiffre suffit : pas besoin du bouton.
    await page.getByLabel('Code à 6 chiffres').fill(CODE_FACTICE)
    await expect(page.getByRole('heading', { level: 1, name: 'Échéances' })).toBeVisible()
    const session = await page.evaluate(() => JSON.parse(localStorage.getItem('memome-session')!))
    expect(session).toMatchObject({ email: serveur.email })
    expect(serveur.appareils.size).toBe(1)
  })

  test('le lien de l’e-mail connecte l’appareil tout seul', async ({ page }) => {
    await page.goto(`/connexion?lien=${LIEN_FACTICE}`)
    await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible()
  })

  test('un lien périmé ramène à la demande de code', async ({ page }) => {
    await page.goto('/connexion?lien=perime')
    await expect(
      page.getByText('Ce lien n’est plus valable. Demande un nouveau code.'),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Recevoir mon code' })).toBeEnabled()
  })

  test('les exemples restent ouverts sans compte', async ({ page }) => {
    await page.goto('/?demo')
    await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible()
  })
})

test('hors connexion, tout reste sur l’appareil, puis part au retour du réseau', async ({
  page,
  context,
  serveur,
}) => {
  await accueil(page)
  await synchronise(page)
  serveur.horsLigne = true
  await context.setOffline(true)

  await noter(page, 'Écrite dans le train')
  await expect(
    contenu(page).getByText('Hors connexion. 1 changement partira au retour du réseau.'),
  ).toBeVisible()
  expect(serveur.liste('notes')).toEqual([])

  serveur.horsLigne = false
  await context.setOffline(false)
  await synchronise(page)
  expect(serveur.liste('notes').map((n) => n.titre)).toEqual(['Écrite dans le train'])
  await expect(contenu(page).getByText(/Hors connexion/)).toHaveCount(0)
})

test('une note écrite sur le PC arrive sur l’iPhone, et retour', async ({
  page,
  browser,
  serveur,
  baseURL,
}) => {
  await accueil(page)
  await noter(page, 'Réserver le garage')
  await synchronise(page)

  const { contexte: iphone, page: telephone } = await autreAppareil(browser, serveur, baseURL)
  await accueil(telephone)
  const rangee = contenu(telephone).getByRole('link', { name: /Réserver le garage/ })
  await expect(rangee).toBeVisible()

  // Changée sur l'iPhone…
  await rangee.click()
  await telephone.getByLabel('Titre').fill('Garage réservé')
  await enregistre(telephone)
  await expect
    .poll(() => serveur.liste('notes').map((n) => n.titre), { timeout: 10_000 })
    .toEqual(['Garage réservé'])

  // … et retrouvée sur le PC au retour sur l'appli.
  await page.reload()
  await expect(contenu(page).getByRole('link', { name: /Garage réservé/ })).toBeVisible()
  await iphone.close()
})

test('les appareils connectés, et la déconnexion à distance d’un téléphone perdu', async ({
  page,
  browser,
  serveur,
  baseURL,
}) => {
  const { contexte: iphone, page: telephone } = await autreAppareil(browser, serveur, baseURL)
  await accueil(telephone)

  await page.goto('/reglages')
  const appareils = page.getByRole('list').filter({ hasText: 'Cet appareil' })
  await expect(appareils.getByRole('listitem')).toHaveCount(2)
  await sansDefautAxe(page, 'réglages connectés')
  await appareils.getByRole('button', { name: 'Déconnecter' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Déconnecter' }).click()
  await expect(page.getByText('Navigateur de test est déconnecté')).toBeVisible()
  await expect(appareils.getByRole('listitem')).toHaveCount(1)

  // Le téléphone l'apprend au prochain échange : l'appli se verrouille.
  await telephone.reload()
  await expect(telephone.getByRole('heading', { level: 1, name: 'Connexion' })).toBeVisible()
  await iphone.close()
})

test('se déconnecter verrouille l’appareil, ses notes restent', async ({ page, serveur }) => {
  await accueil(page)
  await noter(page, 'Gardée sur l’appareil')
  await page.goto('/reglages')
  await page.getByRole('button', { name: 'Me déconnecter' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Me déconnecter' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Connexion' })).toBeVisible()
  expect(serveur.appareils.size).toBe(0)
  expect(serveur.liste('notes').map((n) => n.titre)).toEqual(['Gardée sur l’appareil'])
})

test('importe une sauvegarde du prototype collée, sans rien doubler', async ({ page, serveur }) => {
  // Une sauvegarde inventée, au format de « Copier une sauvegarde » du prototype.
  const sauvegarde = {
    version: 1,
    exporte: '2026-12-31T20:00:00.000Z',
    cats: [{ id: 'jardin', nom: 'Jardin', c: '#5E8C61', vue: 'tableau' }],
    notes: [
      {
        id: 'haie',
        type: 'note',
        cat: 'jardin',
        titre: 'Tailler la haie',
        statut: 'encours',
        maj: '2026-12-20',
      },
      { id: 'velo', type: 'note', cat: 'notes', titre: 'Réparer le vélo', maj: '2026-12-21' },
      {
        id: 'budget-2026',
        type: 'budget',
        annee: 2026,
        cibles: [700, 250, 180, 500, 150],
        epargne: 800,
      },
    ],
    mois: {
      '2026-12': [
        { id: 'l1', l: 'Courses', v: '45', e: 45, k: 'd', g: 1 },
        { id: 'l2', l: 'Taxi', v: '25k', e: 38.11, k: 'd', g: 2 },
      ],
    },
  }
  await page.goto('/importer')
  await sansDefautAxe(page, 'import : choix')
  await page.getByLabel('Ou colle la sauvegarde ici').fill('pas une sauvegarde')
  await page.getByRole('button', { name: 'Lire la sauvegarde' }).click()
  await expect(page.getByRole('alert')).toContainText('pas du JSON')

  await page.getByLabel('Ou colle la sauvegarde ici').fill(JSON.stringify(sauvegarde))
  await page.getByRole('button', { name: 'Lire la sauvegarde' }).click()
  await expect(page.getByText('2 notes', { exact: true })).toBeVisible()
  await expect(page.getByText('1 catégorie à créer')).toBeVisible()
  await expect(page.getByText('2 lignes de budget')).toBeVisible()
  await sansDefautAxe(page, 'import : aperçu')
  await page.getByRole('button', { name: 'Importer mes notes' }).click()

  await expect(page.getByText('2 notes importées')).toBeVisible()
  await expect(contenu(page).getByRole('link', { name: /Tailler la haie/ })).toBeVisible()
  await synchronise(page)
  expect(serveur.liste('notes')).toHaveLength(2)
  expect(serveur.liste('lignes')).toHaveLength(2)

  // Rejouer l'import : rien de neuf.
  await page.goto('/importer')
  await page.getByLabel('Ou colle la sauvegarde ici').fill(JSON.stringify(sauvegarde))
  await page.getByRole('button', { name: 'Lire la sauvegarde' }).click()
  await page.getByRole('button', { name: 'Importer mes notes' }).click()
  await expect(page.getByText('Rien de neuf : tout était déjà là')).toBeVisible()
})

test('importe les archives d’un fichier, en lecture seule', async ({ page }) => {
  const archives = {
    version: 1,
    notes: [
      {
        id: 'archive-2020',
        type: 'note',
        cat: 'archives',
        archive: true,
        titre: 'Dépenses 2020 (note d’origine)',
        texte: 'Courses:12',
        maj: '2026-12-31',
      },
      {
        id: 'budget-2020',
        type: 'budget',
        cat: 'archives',
        archive: true,
        annee: 2020,
        cibles: [0, 0, 0, 0, 0],
        epargne: 0,
      },
    ],
    mois: { '2020-01': [{ id: 'a1', l: 'Courses', v: '12', e: 12, k: 'd', g: 1 }] },
  }
  await page.goto('/importer?type=archives')
  await page.getByLabel('Fichier de la sauvegarde').setInputFiles({
    name: 'memome-archives.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(archives)),
  })
  await expect(page.getByText('1 note d’origine')).toBeVisible()
  await page.getByRole('button', { name: 'Importer les archives' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Archives' })).toBeVisible()
  await contenu(page)
    .getByRole('link', { name: /Dépenses 2020/ })
    .click()
  await expect(page.getByLabel('Titre')).toHaveCount(0)
})

test('télécharge une sauvegarde de tout l’appareil', async ({ page }) => {
  await accueil(page)
  await noter(page, 'Dans la sauvegarde')
  await page.goto('/reglages')
  const [telechargement] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Télécharger une sauvegarde' }).click(),
  ])
  expect(telechargement.suggestedFilename()).toMatch(/^memome-\d{4}-\d{2}-\d{2}\.json$/)
  const contenuFichier = JSON.parse(await readFile(await telechargement.path(), 'utf8'))
  expect(contenuFichier).toMatchObject({ format: 'memome', version: 1 })
  expect(contenuFichier.notes.map((n: { titre: string }) => n.titre)).toEqual([
    'Dans la sauvegarde',
  ])
})

test('tout effacer efface partout', async ({ page, browser, serveur, baseURL }) => {
  await accueil(page)
  await noter(page, 'À effacer')
  await synchronise(page)
  const { contexte: iphone, page: telephone } = await autreAppareil(browser, serveur, baseURL)
  await accueil(telephone)
  await expect(contenu(telephone).getByRole('link', { name: /À effacer/ })).toBeVisible()

  await page.goto('/reglages')
  await page.getByRole('button', { name: 'Tout effacer' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Tout effacer' }).click()
  await expect(page.getByText('Tout est effacé')).toBeVisible()
  expect(serveur.liste('notes')).toEqual([])
  expect(serveur.generation).toBe(2)

  await telephone.reload()
  await expect(contenu(telephone).getByText('Aucune note pour l’instant.')).toBeVisible()
  await iphone.close()
})
