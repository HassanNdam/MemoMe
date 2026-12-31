// Une IndexedDB en mémoire, posée avant Dexie.
import 'fake-indexeddb/auto'
import { creerNote, type Moment } from '@memome/core'
import { afterEach, describe, expect, it } from 'vitest'
import type { Donnees } from './depot.ts'
import { BaseMemoMe, depotDexie, preparer } from './depot-dexie.ts'
import { creerJournal, type Stockage } from './journal.ts'

/** Un localStorage en mémoire. */
function stockageMemoire(): Stockage & { cles: () => string[] } {
  const m = new Map<string, string>()
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    cles: () => [...m.keys()],
  }
}

const QUAND: Moment = { instant: '2027-02-10T09:00:00.000Z', jour: '2027-02-10' }
let n = 0
const bases: BaseMemoMe[] = []
const nouvelleBase = (nom = `test-${++n}`) => {
  const b = new BaseMemoMe(nom)
  bases.push(b)
  return b
}
afterEach(async () => {
  for (const b of bases.splice(0)) await b.delete()
})

/** Attend la première émission qui remplit la condition. */
function attendre(
  depot: ReturnType<typeof depotDexie>,
  condition: (d: Donnees) => boolean,
): Promise<Donnees> {
  return new Promise((resoudre, rejeter) => {
    const arreter = depot.surveiller((d) => {
      if (!condition(d)) return
      queueMicrotask(arreter)
      resoudre(d)
    }, rejeter)
  })
}

describe('base IndexedDB', () => {
  it('crée les catégories fixes une seule fois', async () => {
    const base = nouvelleBase()
    await preparer(base, QUAND)
    await preparer(base, QUAND)
    expect((await base.categories.toArray()).map((c) => c.id).sort()).toEqual([
      'archives',
      'argent',
      'notes',
    ])
  })

  it('efface ce qui est à la corbeille depuis plus de 30 jours', async () => {
    const base = nouvelleBase()
    const note = (id: string, supprimeLe: string | null) => ({
      ...creerNote({ id, titre: id }, QUAND),
      supprimeLe,
    })
    await base.notes.bulkAdd([
      note('vieille', '2027-01-05T09:00:00.000Z'),
      note('recente', '2027-02-01T09:00:00.000Z'),
      note('vivante', null),
    ])
    await preparer(base, QUAND)
    expect((await base.notes.toArray()).map((x) => x.id).sort()).toEqual(['recente', 'vivante'])
  })

  it('lit, écrit et prévient à chaque changement', async () => {
    const depot = depotDexie(nouvelleBase())
    const vide = await attendre(depot, (d) => d.categories.length === 3)
    expect(vide.notes).toEqual([])
    const ecrite = creerNote({ id: 'pain', titre: 'Acheter du pain' }, QUAND)
    const apres = attendre(depot, (d) => d.notes.length === 1)
    await depot.ecrire({ notes: [ecrite] })
    expect((await apres).notes[0]).toEqual(ecrite)
  })

  it('garde les notes d’une ouverture à l’autre', async () => {
    const premiere = depotDexie(nouvelleBase('memome-relue'))
    await premiere.ecrire({ notes: [creerNote({ id: 'a', titre: 'Gardée' }, QUAND)] })
    const relue = depotDexie(nouvelleBase('memome-relue'))
    const d = await attendre(relue, (x) => x.notes.length > 0)
    expect(d.notes[0].titre).toBe('Gardée')
  })

  it('note chaque écriture avant IndexedDB et l’oublie une fois enregistrée', async () => {
    const stockage = stockageMemoire()
    const journal = creerJournal('test-journal', stockage)
    const depot = depotDexie(nouvelleBase(), journal)
    const note = creerNote({ id: 'pain', titre: 'Acheter du pain' }, QUAND)
    const enCours = depot.ecrire({ notes: [note] })
    // L'onglet pourrait se fermer ici : la note est déjà dans le journal.
    expect(journal.restes().notes).toEqual([note])
    await enCours
    expect(journal.restes()).toEqual({})
    expect(stockage.cles()).toEqual([])
  })

  it('remet au démarrage ce qu’une fermeture a interrompu, sans écraser plus récent', async () => {
    const base = nouvelleBase()
    const plusTard: Moment = { instant: '2027-02-10T10:00:00.000Z', jour: '2027-02-10' }
    await base.notes.put(creerNote({ id: 'recente', titre: 'Version de la base' }, plusTard))
    const journal = creerJournal('test-reprise', stockageMemoire())
    journal.noter({
      notes: [
        creerNote({ id: 'recente', titre: 'Vieille version' }, QUAND),
        creerNote({ id: 'perdue', titre: 'Tapée juste avant de fermer' }, QUAND),
      ],
    })
    await preparer(base, QUAND, journal)
    expect((await base.notes.get('recente'))?.titre).toBe('Version de la base')
    expect((await base.notes.get('perdue'))?.titre).toBe('Tapée juste avant de fermer')
    expect(journal.restes()).toEqual({})
  })

  it('garde la dernière version notée quand une écriture plus ancienne se confirme', () => {
    const journal = creerJournal('test-ordre', stockageMemoire())
    // Deux clics dans la même milliseconde : même date de modification.
    const v1 = creerNote({ id: 'a', titre: 'v1' }, QUAND)
    const v2 = { ...v1, titre: 'v2' }
    const n1 = journal.noter({ notes: [v1] })
    const n2 = journal.noter({ notes: [v2] })
    journal.oublier({ notes: [v1] }, n1)
    expect(journal.restes().notes).toEqual([v2])
    journal.oublier({ notes: [v2] }, n2)
    expect(journal.restes()).toEqual({})
  })
})
