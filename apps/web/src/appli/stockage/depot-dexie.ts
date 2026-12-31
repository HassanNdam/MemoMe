import {
  categoriesFixes,
  estAPurger,
  momentDe,
  type Budget,
  type Categorie,
  type Element,
  type LigneBudget,
  type Moment,
  type MotAppris,
  type Note,
} from '@memome/core'
import { Dexie, liveQuery, type EntityTable, type Table } from 'dexie'
import type { Depot, Donnees, Ecriture } from './depot.ts'
import { creerJournal, type Journal } from './journal.ts'

/**
 * La base IndexedDB de l'appareil (ADR-0006) : une table par liste, un élément par ligne,
 * rangé sous son identifiant. Les index servent aux lectures par catégorie, par mois et,
 * au sprint 5, à l'envoi de ce qui a changé depuis la dernière synchronisation.
 */
export class BaseMemoMe extends Dexie {
  categories!: EntityTable<Categorie, 'id'>
  notes!: EntityTable<Note, 'id'>
  budgets!: EntityTable<Budget, 'id'>
  lignes!: EntityTable<LigneBudget, 'id'>
  dictionnaire!: EntityTable<MotAppris, 'id'>

  constructor(nom = 'memome') {
    super(nom)
    this.version(1).stores({
      categories: 'id, modifieLe',
      notes: 'id, categorieId, modifieLe',
      budgets: 'id, annee, modifieLe',
      lignes: 'id, mois, modifieLe',
    })
    // Sprint 4 : les libellés rangés à la main. Dexie ajoute la table sans toucher aux autres.
    this.version(2).stores({ dictionnaire: 'id, modifieLe' })
  }
}

const tables = (b: BaseMemoMe) => [b.categories, b.notes, b.budgets, b.lignes, b.dictionnaire]

/** Le journal des écritures en cours de cette base, dans localStorage. */
export const journalDe = (base: BaseMemoMe): Journal => creerJournal(`${base.name}-en-attente`)

/**
 * À l'ouverture : remet les écritures que la dernière fermeture a interrompues (sauf si la
 * base a plus récent), crée les catégories fixes qui manquent, et efface pour de bon ce qui
 * est à la corbeille depuis plus de 30 jours.
 */
export async function preparer(
  base: BaseMemoMe,
  quand: Moment = momentDe(),
  journal: Journal = journalDe(base),
): Promise<void> {
  const restes = journal.restes()
  await base.transaction('rw', tables(base), async () => {
    for (const [table, elements] of [
      [base.categories, restes.categories],
      [base.notes, restes.notes],
      [base.budgets, restes.budgets],
      [base.lignes, restes.lignes],
      [base.dictionnaire, restes.dictionnaire],
    ] as [Table<Element, string>, Element[] | undefined][]) {
      for (const x of elements ?? []) {
        const present = await table.get(x.id)
        if (!present || present.modifieLe <= x.modifieLe) await table.put(x)
      }
    }
    const presentes = new Set(await base.categories.toCollection().primaryKeys())
    const manquantes = categoriesFixes(quand).filter((c) => !presentes.has(c.id))
    if (manquantes.length) await base.categories.bulkAdd(manquantes)
    for (const table of tables(base) as Table<Element, string>[]) {
      await table.filter((e) => estAPurger(e, quand.instant)).delete()
    }
  })
  journal.vider()
}

async function toutLire(base: BaseMemoMe): Promise<Donnees> {
  return base.transaction('r', tables(base), async () => ({
    categories: await base.categories.toArray(),
    notes: await base.notes.toArray(),
    budgets: await base.budgets.toArray(),
    lignes: await base.lignes.toArray(),
    dictionnaire: await base.dictionnaire.toArray(),
  }))
}

export function depotDexie(
  base: BaseMemoMe = new BaseMemoMe(),
  journal: Journal = journalDe(base),
): Depot {
  const pret = preparer(base, momentDe(), journal)
  return {
    immediates: () => null,
    surveiller(rappel, erreur) {
      let abonnement: { unsubscribe(): void } | null = null
      let arrete = false
      pret.then(() => {
        if (arrete) return
        // liveQuery relit la base après chaque écriture, de cet onglet comme des autres.
        abonnement = liveQuery(() => toutLire(base)).subscribe({ next: rappel, error: erreur })
      }, erreur)
      return () => {
        arrete = true
        abonnement?.unsubscribe()
      }
    },
    async ecrire(e: Ecriture) {
      // Noté avant la moindre attente : si l'onglet se ferme maintenant, rien n'est perdu.
      const n = journal.noter(e)
      await pret
      await base.transaction('rw', tables(base), async () => {
        if (e.categories?.length) await base.categories.bulkPut(e.categories)
        if (e.notes?.length) await base.notes.bulkPut(e.notes)
        if (e.budgets?.length) await base.budgets.bulkPut(e.budgets)
        if (e.lignes?.length) await base.lignes.bulkPut(e.lignes)
        if (e.dictionnaire?.length) await base.dictionnaire.bulkPut(e.dictionnaire)
      })
      journal.oublier(e, n)
    },
  }
}

/**
 * Demande au navigateur de ne pas effacer la base quand l'appareil manque de place
 * (Safari le fait au bout de quelques semaines sans visite, sauf pour une appli installée).
 */
export function demanderStockageDurable(): void {
  void navigator.storage?.persist?.().catch(() => {})
}
