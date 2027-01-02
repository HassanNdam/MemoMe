// Une IndexedDB en mémoire, posée avant Dexie.
import 'fake-indexeddb/auto'
import { creerNote, modifierNote, type Moment, type Note } from '@memome/core'
import { Dexie } from 'dexie'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ServeurFactice } from '../../../e2e/serveur-factice.ts'
import type { DepotSynchro } from '../stockage/depot.ts'
import { BaseMemoMe, depotDexie } from '../stockage/depot-dexie.ts'
import { creerJournal } from '../stockage/journal.ts'
import { creerApi, ErreurApi, HorsLigne } from './api.ts'
import { nomAppareil } from './appareil.ts'
import { decrireSynchro } from './description.ts'
import { creerMagasinSession, type StockageSession } from './session.ts'
import { Synchro } from './synchro.ts'

const moment = (secondes: number): Moment => {
  const d = new Date(Date.UTC(2027, 0, 5, 9, 0, secondes))
  return { instant: d.toISOString(), jour: '2027-01-05' }
}

/** Le serveur factice derrière fetch, comme le navigateur le verrait. */
function fetchVers(serveur: ServeurFactice): typeof fetch {
  return async (entree, init) => {
    if (serveur.horsLigne) throw new TypeError('Failed to fetch')
    const entetes = (init?.headers ?? {}) as Record<string, string>
    const jeton = entetes.Authorization?.replace('Bearer ', '') ?? null
    const corps = init?.body ? JSON.parse(String(init.body)) : undefined
    const r = serveur.traiter(init?.method ?? 'GET', String(entree), corps, jeton)
    return new Response(r.corps === null ? null : JSON.stringify(r.corps), { status: r.statut })
  }
}

function stockageMemoire(): StockageSession {
  const m = new Map<string, string>()
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  }
}

let n = 0
const bases: BaseMemoMe[] = []
afterEach(async () => {
  for (const b of bases.splice(0)) await b.delete()
})

interface Appareil {
  base: BaseMemoMe
  depot: DepotSynchro
  synchro: Synchro
  jeton: string | null
}

/** Un appareil : sa base, sa file d'envoi et sa synchronisation, connecté au serveur. */
function appareil(serveur: ServeurFactice, connecte = true): Appareil {
  const base = new BaseMemoMe(`synchro-${++n}`)
  bases.push(base)
  const depot = depotDexie(base, creerJournal(`j-${n}`, stockageMemoire()))
  const a: Appareil = {
    base,
    depot,
    synchro: null!,
    jeton: connecte ? serveur.connecter().jeton : null,
  }
  const api = creerApi({
    jeton: () => a.jeton,
    surRefus: () => (a.jeton = null),
    fetch: fetchVers(serveur),
  })
  a.synchro = new Synchro(depot, api, { connecte: () => a.jeton !== null, delai: 1 })
  return a
}

const note = (titre: string, secondes = 0, id?: string): Note =>
  creerNote({ id, titre }, moment(secondes))

const notesDe = async (a: Appareil) => (await a.base.notes.toArray()).map((x) => x.titre).sort()

describe('la synchronisation entre deux appareils', () => {
  it('envoie ce que l’appareil a écrit, et l’autre le reçoit', async () => {
    const serveur = new ServeurFactice()
    const pc = appareil(serveur)
    const iphone = appareil(serveur)
    await pc.depot.ecrire({ notes: [note('Appeler le garage')] })
    expect(await pc.depot.nombreAEnvoyer()).toBe(1)

    await pc.synchro.lancer()
    expect(serveur.liste('notes').map((x) => x.titre)).toEqual(['Appeler le garage'])
    expect(pc.synchro.lire()).toMatchObject({ phase: 'a-jour', enAttente: 0 })

    await iphone.synchro.lancer()
    expect(await notesDe(iphone)).toEqual(['Appeler le garage'])
    // Reçu du serveur : rien à renvoyer.
    expect(await iphone.depot.nombreAEnvoyer()).toBe(0)
    expect(await iphone.depot.lireRepere()).toEqual({ curseur: 1, generation: 1 })
  })

  it('garde la file hors connexion et l’envoie au retour du réseau', async () => {
    const serveur = new ServeurFactice()
    const pc = appareil(serveur)
    serveur.horsLigne = true
    await pc.depot.ecrire({ notes: [note('Sans réseau')] })

    await pc.synchro.lancer()
    expect(pc.synchro.lire()).toMatchObject({ phase: 'hors-ligne', enAttente: 1 })
    expect(decrireSynchro(pc.synchro.lire()).texte).toBe(
      'Hors connexion : 1 changement partira au retour du réseau',
    )

    serveur.horsLigne = false
    await pc.synchro.lancer()
    expect(pc.synchro.lire()).toMatchObject({ phase: 'a-jour', enAttente: 0 })
    expect(serveur.liste('notes')).toHaveLength(1)
  })

  it('ne tente rien sans réseau ni sans session', async () => {
    const serveur = new ServeurFactice()
    const sansSession = appareil(serveur, false)
    await sansSession.depot.ecrire({ notes: [note('Sur cet appareil')] })
    await sansSession.synchro.lancer()
    expect(sansSession.synchro.lire()).toMatchObject({ phase: 'local', enAttente: 1 })

    const pc = appareil(serveur)
    const sansReseau = new Synchro(
      pc.depot,
      creerApi({ jeton: () => pc.jeton, fetch: fetchVers(serveur) }),
      {
        connecte: () => true,
        enLigne: () => false,
      },
    )
    await sansReseau.lancer()
    expect(sansReseau.lire().phase).toBe('hors-ligne')
    expect(serveur.appels).toEqual([])
  })

  it('fait gagner la version la plus récente, le serveur à égalité', async () => {
    const serveur = new ServeurFactice()
    const pc = appareil(serveur)
    const iphone = appareil(serveur)
    const depart = note('Départ', 0, 'n1')
    await pc.depot.ecrire({ notes: [depart] })
    await pc.synchro.lancer()
    await iphone.synchro.lancer()

    // Les deux changent la note sans réseau ; le PC plus tard que l'iPhone.
    await iphone.depot.ecrire({ notes: [modifierNote(depart, { titre: 'iPhone' }, moment(2))] })
    await pc.depot.ecrire({ notes: [modifierNote(depart, { titre: 'PC' }, moment(5))] })
    await pc.synchro.lancer()
    await iphone.synchro.lancer()

    expect(await notesDe(iphone)).toEqual(['PC'])
    expect(await iphone.depot.nombreAEnvoyer()).toBe(0)
    expect(serveur.liste('notes').map((x) => x.titre)).toEqual(['PC'])

    // Même date, contenu différent : le serveur garde la sienne, l'appareil la prend.
    await iphone.depot.ecrire({ notes: [modifierNote(depart, { titre: 'Égalité' }, moment(5))] })
    await iphone.synchro.lancer()
    expect(await notesDe(iphone)).toEqual(['PC'])
  })

  it('n’écrase pas un changement fait sur l’appareil pendant l’échange', async () => {
    const serveur = new ServeurFactice()
    const pc = appareil(serveur)
    const depart = note('Départ', 0, 'n1')
    await pc.depot.ecrire({ notes: [depart] })
    // La version reçue est plus ancienne que celle de l'appareil : elle ne passe pas.
    await pc.depot.recevoir({ notes: [modifierNote(depart, { titre: 'Vieille' }, moment(-5))] })
    expect(await notesDe(pc)).toEqual(['Départ'])
    expect(await pc.depot.nombreAEnvoyer()).toBe(1)
    // Plus récente : elle passe, et la file n'a plus rien à envoyer pour cette note.
    await pc.depot.recevoir({ notes: [modifierNote(depart, { titre: 'Neuve' }, moment(5))] })
    expect(await notesDe(pc)).toEqual(['Neuve'])
    expect(await pc.depot.nombreAEnvoyer()).toBe(0)
  })

  it('reçoit par pages sans rien sauter', async () => {
    const serveur = new ServeurFactice()
    serveur.page = 2
    const pc = appareil(serveur)
    const iphone = appareil(serveur)
    await pc.depot.ecrire({ notes: [1, 2, 3, 4, 5].map((i) => note(`Note ${i}`, i)) })
    await pc.synchro.lancer()

    await iphone.synchro.lancer()
    expect(await notesDe(iphone)).toEqual(['Note 1', 'Note 2', 'Note 3', 'Note 4', 'Note 5'])
    expect(serveur.appels.filter((a) => a === 'GET /sync').length).toBeGreaterThanOrEqual(4)
  })

  it('envoie une grosse file par lots', async () => {
    const serveur = new ServeurFactice()
    const pc = appareil(serveur)
    const lent = new Synchro(
      pc.depot,
      creerApi({ jeton: () => pc.jeton, fetch: fetchVers(serveur) }),
      {
        connecte: () => true,
        lot: 2,
      },
    )
    await pc.depot.ecrire({ notes: [1, 2, 3, 4, 5].map((i) => note(`Note ${i}`, i)) })
    await lent.lancer()
    expect(serveur.appels.filter((a) => a === 'POST /sync')).toHaveLength(3)
    expect(serveur.liste('notes')).toHaveLength(5)
  })
})

describe('tout effacer', () => {
  it('efface le serveur, puis chaque appareil à sa prochaine synchronisation', async () => {
    const serveur = new ServeurFactice()
    const pc = appareil(serveur)
    const iphone = appareil(serveur)
    await pc.depot.ecrire({ notes: [note('À effacer')] })
    await pc.synchro.lancer()
    await iphone.synchro.lancer()

    await pc.synchro.toutEffacer()
    expect(serveur.generation).toBe(2)
    expect(await notesDe(pc)).toEqual([])
    // Les catégories fixes reviennent.
    expect((await pc.base.categories.toArray()).map((c) => c.id).sort()).toEqual([
      'archives',
      'argent',
      'notes',
    ])

    // L'iPhone avait changé quelque chose entre-temps : le serveur refuse, l'iPhone efface.
    await iphone.depot.ecrire({ notes: [note('Écrit avant de savoir')] })
    await iphone.synchro.lancer()
    expect(await notesDe(iphone)).toEqual([])
    expect(await iphone.depot.lireRepere()).toEqual({ curseur: 0, generation: 2 })
    expect(serveur.liste('notes')).toEqual([])
  })

  it('apprend l’effacement en recevant, même sans rien à envoyer', async () => {
    const serveur = new ServeurFactice()
    const pc = appareil(serveur)
    const iphone = appareil(serveur)
    await pc.depot.ecrire({ notes: [note('À effacer')] })
    await pc.synchro.lancer()
    await iphone.synchro.lancer()
    await pc.synchro.toutEffacer()
    await pc.depot.ecrire({ notes: [note('Après l’effacement')] })
    await pc.synchro.lancer()

    await iphone.synchro.lancer()
    expect(await notesDe(iphone)).toEqual(['Après l’effacement'])
  })

  it('sans session, efface seulement l’appareil ; sans réseau, refuse', async () => {
    const serveur = new ServeurFactice()
    const seul = appareil(serveur, false)
    await seul.depot.ecrire({ notes: [note('Locale')] })
    await seul.synchro.toutEffacer()
    expect(await notesDe(seul)).toEqual([])
    expect(serveur.appels).toEqual([])

    const pc = appareil(serveur)
    const sansReseau = new Synchro(pc.depot, creerApi({ jeton: () => pc.jeton }), {
      connecte: () => true,
      enLigne: () => false,
    })
    await expect(sansReseau.toutEffacer()).rejects.toBeInstanceOf(HorsLigne)
    // Rien n'a été effacé ; la base finit de s'ouvrir avant la fin du test.
    expect(await pc.depot.lireRepere()).toEqual({ curseur: 0, generation: null })
  })
})

describe('restaurer une sauvegarde', () => {
  it('envoie d’abord ce qui attend, remplace tout ici, et les autres appareils suivent', async () => {
    const serveur = new ServeurFactice()
    const pc = appareil(serveur)
    const iphone = appareil(serveur)
    await pc.depot.ecrire({ notes: [note('Sauvegardée')] })
    await pc.synchro.lancer()
    await iphone.synchro.lancer()
    const { id } = serveur.sauvegarder()
    // Écrite après la sauvegarde, pas encore partie.
    await pc.depot.ecrire({ notes: [note('Après', 5)] })

    const r = await pc.synchro.restaurer(`/backups/${id}/restore`)

    expect(r.generation).toBe(2)
    expect(await notesDe(pc)).toEqual(['Sauvegardée'])
    expect(await pc.depot.lireRepere()).toMatchObject({ generation: 2 })
    // L'état d'avant, gardé par le serveur, a bien la note qui attendait.
    const avant = serveur.sauvegardes.find((s) => s.declenchee === 'restauration')!
    expect(avant.contenu.notes.map((n) => n.titre).sort()).toEqual(['Après', 'Sauvegardée'])
    await iphone.synchro.lancer()
    expect(await notesDe(iphone)).toEqual(['Sauvegardée'])
  })

  it('sans réseau, refuse sans rien toucher', async () => {
    const serveur = new ServeurFactice()
    const pc = appareil(serveur)
    await pc.depot.ecrire({ notes: [note('Gardée')] })
    const sansReseau = new Synchro(pc.depot, creerApi({ jeton: () => pc.jeton }), {
      connecte: () => true,
      enLigne: () => false,
    })
    await expect(sansReseau.restaurer('/backups/1/restore')).rejects.toBeInstanceOf(HorsLigne)
    expect(await notesDe(pc)).toEqual(['Gardée'])
  })
})

describe('session refusée et erreurs', () => {
  it('verrouille l’appareil déconnecté à distance, sans perdre sa file', async () => {
    const serveur = new ServeurFactice()
    const iphone = appareil(serveur)
    serveur.appareils.clear()
    await iphone.depot.ecrire({ notes: [note('Gardée')] })

    await iphone.synchro.lancer()
    expect(iphone.jeton).toBeNull()
    expect(iphone.synchro.lire()).toMatchObject({ phase: 'local', enAttente: 1 })
  })

  it('réessaie plus tard quand le serveur refuse', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const serveur = new ServeurFactice()
    const pc = appareil(serveur)
    const enPanne: typeof fetch = async () => new Response('{"message":"Boum"}', { status: 500 })
    const s = new Synchro(pc.depot, creerApi({ jeton: () => pc.jeton, fetch: enPanne }), {
      connecte: () => true,
      reessai: 60_000,
    })
    await pc.depot.ecrire({ notes: [note('En attente')] })
    await s.lancer()
    expect(s.lire()).toMatchObject({ phase: 'erreur', enAttente: 1 })
    expect(decrireSynchro(s.lire()).court).toBe('Pas envoyé')
    s.arreter()
    vi.restoreAllMocks()
  })

  it('une demande pendant un échange en relance un juste après', async () => {
    const serveur = new ServeurFactice()
    const pc = appareil(serveur)
    await pc.depot.ecrire({ notes: [note('Une')] })
    const premier = pc.synchro.lancer()
    await pc.depot.ecrire({ notes: [note('Deux', 1)] })
    const second = pc.synchro.lancer()
    expect(second).toBe(premier)
    await second
    expect(serveur.liste('notes')).toHaveLength(2)
    expect(pc.synchro.lire().phase).toBe('a-jour')
  })

  it('planifie l’envoi après une écriture', async () => {
    const serveur = new ServeurFactice()
    const pc = appareil(serveur)
    const changements: string[] = []
    pc.synchro.abonner(() => changements.push(pc.synchro.lire().phase))
    await pc.depot.ecrire({ notes: [note('Planifiée')] })
    pc.synchro.planifier(1)
    await vi.waitFor(() => expect(serveur.liste('notes')).toHaveLength(1))
    await vi.waitFor(() => expect(pc.synchro.lire().phase).toBe('a-jour'))
    expect(changements).toContain('envoi')
  })
})

describe('la file d’envoi d’une base existante', () => {
  it('reprend tout ce qui existait avant la version 3 de la base', async () => {
    const nom = `ancienne-${++n}`
    const ancienne = new Dexie(nom)
    ancienne.version(2).stores({
      categories: 'id, modifieLe',
      notes: 'id, categorieId, modifieLe',
      budgets: 'id, annee, modifieLe',
      lignes: 'id, mois, modifieLe',
      dictionnaire: 'id, modifieLe',
    })
    await ancienne.table('notes').bulkPut([note('Avant', 0), note('Aussi avant', 1)])
    ancienne.close()

    const base = new BaseMemoMe(nom)
    bases.push(base)
    const depot = depotDexie(base, creerJournal(`j-${n}`, stockageMemoire()))
    expect(await depot.nombreAEnvoyer()).toBe(2)
    const lot = await depot.aEnvoyer(10)
    expect(lot.notes?.map((x) => x.titre).sort()).toEqual(['Aussi avant', 'Avant'])
  })

  it('oublie ce qui a disparu de l’appareil depuis', async () => {
    const serveur = new ServeurFactice()
    const pc = appareil(serveur)
    const partie = note('Partie')
    await pc.depot.ecrire({ notes: [partie] })
    await pc.base.notes.delete(partie.id)
    expect(await pc.depot.aEnvoyer(10)).toEqual({})
    expect(await pc.depot.nombreAEnvoyer()).toBe(0)
  })
})

describe('l’API, la session et le nom de l’appareil', () => {
  it('traduit les réponses de l’API', async () => {
    const reponses: Response[] = [
      new Response('{"message":"x","errors":{"code":["Code incorrect. Encore 4 essais."]}}', {
        status: 422,
      }),
      new Response('<html>maintenance</html>', { status: 200 }),
      new Response('', { status: 503 }),
      new Response('{"ok":true}', { status: 200 }),
      new Response('{}', { status: 418 }),
    ]
    const api = creerApi({ jeton: () => null, fetch: async () => reponses.shift()! })
    await expect(api.appeler('POST', '/auth/verify', {})).rejects.toThrow(
      'Code incorrect. Encore 4 essais.',
    )
    await expect(api.appeler('GET', '/health')).rejects.toBeInstanceOf(HorsLigne)
    await expect(api.appeler('GET', '/health')).rejects.toBeInstanceOf(HorsLigne)
    await expect(api.appeler('GET', '/health')).resolves.toEqual({ ok: true })
    const erreur = await api.appeler('GET', '/x').catch((e: unknown) => e)
    expect(erreur).toBeInstanceOf(ErreurApi)
    expect((erreur as ErreurApi).message).toBe('Erreur 418')
  })

  it('garde la session dans le stockage, et la relit pareille', () => {
    const stockage = stockageMemoire()
    const sessions = creerMagasinSession(stockage, 'test-session')
    const vus: number[] = []
    const arreter = sessions.abonner(() => vus.push(1))
    expect(sessions.lire()).toBeNull()
    sessions.ecrire({ jeton: 'j', email: 'moi@exemple.fr', appareilId: 3, appareil: 'PC · Edge' })
    expect(sessions.lire()).toBe(sessions.lire())
    expect(sessions.lire()?.appareilId).toBe(3)
    stockage.setItem('test-session', '{pas du json')
    expect(sessions.lire()).toBeNull()
    sessions.ecrire(null)
    expect(sessions.lire()).toBeNull()
    arreter()
    expect(vus).toHaveLength(2)
  })

  it('nomme l’appareil sans rien de trop précis', () => {
    const ua = {
      iphone:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
      edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      pixel:
        'Mozilla/5.0 (Linux; Android 15; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
      mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) Gecko/20100101 Firefox/133.0',
    }
    expect(nomAppareil(ua.iphone)).toBe('iPhone · Safari')
    expect(nomAppareil(ua.iphone, true)).toBe('iPhone · appli')
    expect(nomAppareil(ua.edge)).toBe('PC · Edge')
    expect(nomAppareil(ua.pixel)).toBe('Téléphone Android · Chrome')
    expect(nomAppareil(ua.ipad)).toBe('iPad · Safari')
    expect(nomAppareil(ua.mac)).toBe('Mac · Firefox')
    expect(nomAppareil('')).toBe('Appareil')
  })
})
