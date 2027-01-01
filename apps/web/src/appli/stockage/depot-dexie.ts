import {
  categoriesFixes,
  estAPurger,
  LISTES,
  momentDe,
  type Budget,
  type Categorie,
  type Element,
  type Instant,
  type LigneBudget,
  type Moment,
  type MotAppris,
  type NomListe,
  type Note,
} from '@memome/core'
import { Dexie, liveQuery, type EntityTable, type Table } from 'dexie'
import type { DepotSynchro, Donnees, Ecriture, RepereSynchro } from './depot.ts'
import { creerJournal, type Journal } from './journal.ts'

/** Un élément à envoyer au serveur : sa liste, son identifiant, la version à envoyer. */
export interface Envoi {
  /** « notes:… » : un seul envoi par élément, le plus récent. */
  cle: string
  liste: NomListe
  id: string
  modifieLe: Instant
}

const cleEnvoi = (liste: NomListe, id: string) => `${liste}:${id}`
const REPERE = 'repere'

/**
 * La base IndexedDB de l'appareil (ADR-0006) : une table par liste, un élément par ligne,
 * rangé sous son identifiant. Les index servent aux lectures par catégorie et par mois.
 */
export class BaseMemoMe extends Dexie {
  categories!: EntityTable<Categorie, 'id'>
  notes!: EntityTable<Note, 'id'>
  budgets!: EntityTable<Budget, 'id'>
  lignes!: EntityTable<LigneBudget, 'id'>
  dictionnaire!: EntityTable<MotAppris, 'id'>
  /** La file d'envoi vers le serveur (sprint 5). */
  envois!: EntityTable<Envoi, 'cle'>
  /** Ce que la synchronisation se rappelle : curseur et génération. */
  synchro!: Table<RepereSynchro & { cle: string }, string>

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
    // Sprint 5 : la file d'envoi. Tout ce qui existait avant n'est jamais parti : il y entre.
    this.version(3)
      .stores({ envois: 'cle', synchro: 'cle' })
      .upgrade(async (tx) => {
        for (const liste of LISTES) {
          const elements = (await tx.table(liste).toArray()) as Element[]
          await tx.table('envois').bulkPut(elements.map((x) => envoiDe(liste, x)))
        }
      })
  }

  /** La table d'une liste, vue comme une table d'éléments. */
  liste(nom: NomListe): Table<Element, string> {
    return this[nom] as unknown as Table<Element, string>
  }
}

const envoiDe = (liste: NomListe, x: Element): Envoi => ({
  cle: cleEnvoi(liste, x.id),
  liste,
  id: x.id,
  modifieLe: x.modifieLe,
})

const tables = (b: BaseMemoMe) => [b.categories, b.notes, b.budgets, b.lignes, b.dictionnaire]
const toutesLesTables = (b: BaseMemoMe) => [...tables(b), b.envois, b.synchro]

/** Le journal des écritures en cours de cette base, dans localStorage. */
export const journalDe = (base: BaseMemoMe): Journal => creerJournal(`${base.name}-en-attente`)

/** Met les éléments dans leurs tables et dans la file d'envoi, dans la transaction en cours. */
async function ecrireDans(base: BaseMemoMe, e: Ecriture) {
  for (const liste of LISTES) {
    const elements = (e[liste] ?? []) as Element[]
    if (!elements.length) continue
    await base.liste(liste).bulkPut(elements)
    await base.envois.bulkPut(elements.map((x) => envoiDe(liste, x)))
  }
}

/** Les catégories fixes qui manquent. Elles ne partent pas au serveur : elles sont partout pareilles. */
async function ajouterFixes(base: BaseMemoMe) {
  const presentes = new Set(await base.categories.toCollection().primaryKeys())
  const manquantes = categoriesFixes().filter((c) => !presentes.has(c.id))
  if (manquantes.length) await base.categories.bulkAdd(manquantes)
}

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
  await base.transaction('rw', toutesLesTables(base), async () => {
    const aRemettre: Ecriture = {}
    for (const liste of LISTES) {
      const table = base.liste(liste)
      const retenus: Element[] = []
      for (const x of (restes[liste] ?? []) as Element[]) {
        const present = await table.get(x.id)
        if (!present || present.modifieLe <= x.modifieLe) retenus.push(x)
      }
      ;(aRemettre as Record<NomListe, Element[]>)[liste] = retenus
    }
    await ecrireDans(base, aRemettre)
    await ajouterFixes(base)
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
): DepotSynchro {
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
      await base.transaction('rw', toutesLesTables(base), () => ecrireDans(base, e))
      journal.oublier(e, n)
    },

    /* ---------- File d'envoi et synchronisation ---------- */

    async aEnvoyer(limite) {
      await pret
      return base.transaction('rw', toutesLesTables(base), async () => {
        const envois = await base.envois.limit(limite).toArray()
        const lot: Ecriture = {}
        for (const liste of LISTES) {
          const ids = envois.filter((x) => x.liste === liste).map((x) => x.id)
          if (!ids.length) continue
          const trouves = await base.liste(liste).bulkGet(ids)
          // Effacé de l'appareil depuis (corbeille de plus de 30 jours) : plus rien à envoyer.
          const disparus = ids.filter((_, i) => !trouves[i]).map((id) => cleEnvoi(liste, id))
          if (disparus.length) await base.envois.bulkDelete(disparus)
          const presents = trouves.filter((x): x is Element => !!x)
          if (presents.length) (lot as Record<NomListe, Element[]>)[liste] = presents
        }
        return lot
      })
    },

    async nombreAEnvoyer() {
      await pret
      return base.envois.count()
    },

    async envoyes(e) {
      await base.transaction('rw', base.envois, async () => {
        for (const liste of LISTES) {
          for (const x of (e[liste] ?? []) as Element[]) {
            const cle = cleEnvoi(liste, x.id)
            const envoi = await base.envois.get(cle)
            if (envoi && envoi.modifieLe === x.modifieLe) await base.envois.delete(cle)
          }
        }
      })
    },

    async recevoir(e) {
      await pret
      await base.transaction('rw', toutesLesTables(base), async () => {
        for (const liste of LISTES) {
          const table = base.liste(liste)
          for (const x of (e[liste] ?? []) as Element[]) {
            const present = await table.get(x.id)
            if (present && present.modifieLe > x.modifieLe) continue
            await table.put(x)
            // La version du serveur vaut au moins celle qui attendait : plus rien à envoyer.
            const cle = cleEnvoi(liste, x.id)
            const envoi = await base.envois.get(cle)
            if (envoi && envoi.modifieLe <= x.modifieLe) await base.envois.delete(cle)
          }
        }
      })
    },

    async lireRepere() {
      await pret
      const r = await base.synchro.get(REPERE)
      return { curseur: r?.curseur ?? 0, generation: r?.generation ?? null }
    },

    async ecrireRepere(r) {
      await base.synchro.put({ cle: REPERE, curseur: r.curseur, generation: r.generation })
    },

    async toutEffacer() {
      await pret
      journal.vider()
      await base.transaction('rw', toutesLesTables(base), async () => {
        for (const table of toutesLesTables(base)) await table.clear()
        await ajouterFixes(base)
      })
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
