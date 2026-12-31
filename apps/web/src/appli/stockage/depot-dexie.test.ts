// Une IndexedDB en mémoire, posée avant Dexie.
import 'fake-indexeddb/auto'
import { creerNote, type Moment } from '@memome/core'
import { afterEach, describe, expect, it } from 'vitest'
import type { Donnees } from './depot.ts'
import { BaseMemoMe, depotDexie, preparer } from './depot-dexie.ts'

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
})
