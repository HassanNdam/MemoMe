// Sprint 6 : sauvegardes, restauration avec aperçu, Google Drive, raccourci iPhone et rappels.
// Le serveur est factice (serveur-factice.ts) ; le chiffrement et l'envoi vers Google sont testés
// avec Pest, côté API.
import { accueil, contenu, expect, noter, sansDefautAxe, synchronise, test } from './outils.ts'

test('sauvegarde à la demande, puis restaure une sauvegarde du serveur après l’aperçu', async ({
  page,
  serveur,
}) => {
  await accueil(page)
  await noter(page, 'Avant la sauvegarde')
  await synchronise(page)

  await page.goto('/reglages')
  await contenu(page)
    .getByRole('link', { name: /^Sauvegardes/ })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sauvegardes' })).toBeVisible()
  await expect(page.getByText(/Première sauvegarde cette nuit, après 3\sh\s00/)).toBeVisible()
  await page.getByRole('button', { name: 'Sauvegarder maintenant' }).click()
  await expect(page.getByText('Sauvegarde faite')).toBeVisible()
  await expect(page.getByText(/^Sauvegardé aujourd’hui à/)).toBeVisible()
  expect(serveur.sauvegardes).toHaveLength(1)

  await accueil(page)
  await noter(page, 'Après la sauvegarde')
  await synchronise(page)

  await page.goto('/reglages/sauvegardes')
  await contenu(page).getByRole('button', { name: 'Restaurer', exact: true }).first().click()
  const fenetre = page.getByRole('dialog', { name: 'Remplacer tes données par cette sauvegarde ?' })
  const notes = fenetre.getByRole('row', { name: /^Notes/ })
  await expect(notes.getByRole('cell')).toHaveText(['2', '1'])
  await expect(
    fenetre.getByText('1 note d’aujourd’hui n’est pas dans cette sauvegarde.'),
  ).toBeVisible()
  await sansDefautAxe(page, 'aperçu de la restauration')
  await fenetre.getByRole('button', { name: 'Remplacer mes données' }).click()

  await expect(page.getByText('Sauvegarde restaurée')).toBeVisible()
  expect(serveur.generation).toBe(2)
  // L'état d'avant est gardé sur le serveur : on peut y revenir.
  await expect(
    contenu(page)
      .getByRole('list')
      .getByText(/avant une restauration/),
  ).toBeVisible()
  await accueil(page)
  await expect(contenu(page).getByRole('link', { name: /Avant la sauvegarde/ })).toBeVisible()
  await expect(contenu(page).getByRole('link', { name: /Après la sauvegarde/ })).toHaveCount(0)
})

test('restaure un fichier téléchargé, et refuse ce qui n’est pas une sauvegarde', async ({
  page,
  serveur,
}) => {
  await accueil(page)
  await noter(page, 'Note d’aujourd’hui')
  await synchronise(page)
  const [note] = serveur.liste('notes')
  const sauvegarde = {
    format: 'memome',
    version: 1,
    exporteLe: '2027-01-01T02:00:00.000Z',
    categories: serveur.liste('categories'),
    notes: [{ ...note, id: 'du-fichier', titre: 'Note du fichier' }],
    budgets: [],
    lignes: [],
    dictionnaire: [],
  }

  await page.goto('/reglages/sauvegardes')
  const choisir = page.getByLabel('Fichier de sauvegarde à restaurer')
  await choisir.setInputFiles({
    name: 'photo.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"pas":"une sauvegarde"}'),
  })
  const fenetre = page.getByRole('dialog', { name: 'Remplacer tes données par cette sauvegarde ?' })
  await expect(fenetre.getByRole('alert')).toHaveText(
    'Ce fichier n’est pas une sauvegarde de MemoMe.',
  )
  await expect(fenetre.getByRole('button', { name: 'Remplacer mes données' })).toBeDisabled()
  await fenetre.getByRole('button', { name: 'Annuler' }).click()

  await choisir.setInputFiles({
    name: 'memome-2027-01-01.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(sauvegarde)),
  })
  await expect(fenetre.getByText(/Fichier memome-2027-01-01\.json, faite/)).toBeVisible()
  await fenetre.getByRole('button', { name: 'Remplacer mes données' }).click()
  await expect(page.getByText('Sauvegarde restaurée')).toBeVisible()

  await accueil(page)
  await expect(contenu(page).getByRole('link', { name: /Note du fichier/ })).toBeVisible()
  await expect(contenu(page).getByRole('link', { name: /Note d’aujourd’hui/ })).toHaveCount(0)
})

test('relie Google Drive, dit pourquoi quand Google refuse, et délie', async ({
  page,
  serveur,
}) => {
  await page.goto('/reglages/sauvegardes?google=portee')
  await expect(page.getByRole('alert')).toContainText(
    'La case d’accès à Google Drive était décochée',
  )
  await expect(page).toHaveURL(/\/reglages\/sauvegardes$/)

  await page.getByRole('button', { name: 'Relier Google Drive' }).click()
  await expect(
    page.getByText('Google Drive est relié : la prochaine sauvegarde y partira'),
  ).toBeVisible()
  await expect(page.getByText(`Relié à ${serveur.email}`)).toBeVisible()
  await sansDefautAxe(page, 'Google Drive relié')

  serveur.google.erreur = 'Google a retiré l’accès de MemoMe à ton Drive.'
  await page.reload()
  await expect(page.getByText('Google Drive ne reçoit plus les sauvegardes')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Relier à nouveau' })).toBeVisible()

  await page.getByRole('button', { name: 'Délier Google Drive' }).click()
  await expect(page.getByText('Google Drive est délié')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Relier Google Drive' })).toBeVisible()
  expect(serveur.google.relie).toBe(false)
})

test('crée le jeton du raccourci iPhone, montre la marche à suivre, puis le révoque', async ({
  page,
  serveur,
}) => {
  await page.goto('/reglages/sauvegardes')
  await page.getByRole('button', { name: 'Créer le jeton du raccourci' }).click()
  await expect(page.getByText('Bearer 9|jeton-du-raccourci-factice')).toBeVisible()
  await expect(page.getByText(/ce jeton ne sera plus montré/)).toBeVisible()
  await sansDefautAxe(page, 'jeton du raccourci')
  await page.getByRole('button', { name: 'C’est fait' }).click()

  await expect(page.getByText('Le raccourci n’est pas encore passé')).toBeVisible()
  serveur.raccourci!.dernierUsage = new Date().toISOString()
  await page.reload()
  await expect(page.getByText(/^Dernière copie récupérée aujourd’hui à/)).toBeVisible()
  await page.getByRole('button', { name: 'Voir la marche à suivre' }).click()
  await expect(page.getByText(/La valeur n’est montrée qu’à la création du jeton/)).toBeVisible()
  await page.getByRole('button', { name: 'Masquer la marche à suivre' }).click()

  await page.getByRole('button', { name: 'Révoquer', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Révoquer' }).click()
  await expect(page.getByText('Le raccourci ne récupère plus rien')).toBeVisible()
  expect(serveur.raccourci).toBeNull()
})

test('dit quand la clé des sauvegardes manque sur le serveur', async ({ page, serveur }) => {
  serveur.cle = false
  await page.goto('/reglages/sauvegardes')
  await expect(page.getByText('Aucune sauvegarde ne se fait')).toBeVisible()
  await expect(page.getByText('php artisan memome:cles')).toBeVisible()
})

test('règle l’heure et l’e-mail du matin', async ({ page, context, serveur }) => {
  // Chromium sans fenêtre refuse les notifications d'office : ici, elles n'ont pas encore été demandées.
  await context.addInitScript(() =>
    Object.defineProperty(Notification, 'permission', { get: () => 'default' }),
  )
  await page.goto('/reglages')
  await contenu(page)
    .getByRole('link', { name: /^Rappels du matin/ })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: 'Rappels' })).toBeVisible()
  await expect(page.getByLabel('Chaque matin à')).toHaveValue('07:30')
  await expect(page.getByText(`À ${serveur.email}, avec un lien vers chaque note.`)).toBeVisible()

  await page.getByLabel('Chaque matin à').fill('06:45')
  await expect(page.getByText('6 h 45, heure de Paris.')).toBeVisible()
  await page.getByLabel('M’envoyer l’e-mail du matin').uncheck()
  await expect
    .poll(() => serveur.rappels)
    .toMatchObject({ heure: '06:45', email: false, fuseau: 'Europe/Paris' })
  await expect(page.getByRole('button', { name: 'Activer les notifications' })).toBeVisible()
  await sansDefautAxe(page, 'rappels')
})
