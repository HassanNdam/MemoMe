import { nouvelIdentifiant, type Element } from '@memome/core'
import type { Donnees, Ecriture } from './depot.ts'

const LISTES = [
  'categories',
  'notes',
  'budgets',
  'lignes',
  'dictionnaire',
] as const satisfies (keyof Donnees)[]
type Liste = (typeof LISTES)[number]
/** Par liste et par identifiant : la dernière version notée et le numéro de son écriture. */
type Contenu = Partial<Record<Liste, Record<string, { n: string; x: Element }>>>

/** Le strict nécessaire de localStorage, pour pouvoir le remplacer dans les tests. */
export type Stockage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface Journal {
  /** Note une écriture avant de la confier à IndexedDB ; renvoie son numéro. */
  noter(e: Ecriture): string
  /** IndexedDB a enregistré l'écriture n : on l'efface, sauf ce qui a été réécrit depuis. */
  oublier(e: Ecriture, n: string): void
  /** Ce qui n'a pas été confirmé avant le dernier arrêt de l'appli. */
  restes(): Ecriture
  vider(): void
}

/**
 * Le filet des écritures en cours. IndexedDB enregistre en quelques millisecondes, mais une
 * écriture encore en file quand l'onglet se ferme ou se recharge est perdue. localStorage, lui,
 * écrit tout de suite : chaque écriture y est notée, puis effacée une fois confirmée.
 * Au démarrage suivant, ce qui reste est remis dans la base.
 *
 * Chaque écriture a son numéro : deux clics dans la même milliseconde portent la même date de
 * modification, et la confirmation du premier ne doit pas effacer le second.
 */
export function creerJournal(
  cle: string,
  stockage: Stockage | undefined = lireStockage(),
): Journal {
  // Unique par page (deux onglets partagent le journal), puis un compteur.
  const page = nouvelIdentifiant().slice(0, 8)
  let compteur = 0
  const lire = (): Contenu => {
    try {
      return (JSON.parse(stockage?.getItem(cle) ?? '{}') as Contenu | null) ?? {}
    } catch {
      return {}
    }
  }
  const garder = (j: Contenu) => {
    try {
      if (LISTES.some((l) => Object.keys(j[l] ?? {}).length)) {
        stockage?.setItem(cle, JSON.stringify(j))
      } else stockage?.removeItem(cle)
    } catch {
      // Stockage plein ou bloqué : IndexedDB reste la référence, on perd seulement le filet.
    }
  }
  return {
    noter(e) {
      const n = `${page}-${++compteur}`
      const j = lire()
      for (const l of LISTES) for (const x of e[l] ?? []) (j[l] ??= {})[x.id] = { n, x }
      garder(j)
      return n
    },
    oublier(e, n) {
      const j = lire()
      for (const l of LISTES) {
        for (const x of e[l] ?? []) if (j[l]?.[x.id]?.n === n) delete j[l][x.id]
      }
      garder(j)
    },
    restes() {
      const j = lire()
      return Object.fromEntries(
        LISTES.filter((l) => j[l]).map((l) => [l, Object.values(j[l] ?? {}).map((v) => v.x)]),
      ) as Ecriture
    },
    vider: () => garder({}),
  }
}

function lireStockage(): Stockage | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}
