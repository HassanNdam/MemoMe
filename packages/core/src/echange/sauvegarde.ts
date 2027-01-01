// Le format d'échange de MemoMe : une sauvegarde est tout ce que l'appli enregistre, en JSON.
// L'appli le produit (« Télécharger une sauvegarde »), l'API le produit (GET /export) et le
// reçoit (POST /import) : les trois parlent le même format, champ pour champ.
import type { Moment } from '../domaine/dates.ts'
import type {
  Budget,
  Categorie,
  Instant,
  Jour,
  LigneBudget,
  MotAppris,
  Note,
} from '../domaine/types.ts'

/** Les cinq listes que l'appli enregistre, une ligne par élément (ADR-0005). */
export interface Listes {
  categories: Categorie[]
  notes: Note[]
  budgets: Budget[]
  lignes: LigneBudget[]
  dictionnaire: MotAppris[]
}

/** Leurs noms, dans l'ordre où on les écrit : les catégories avant les notes qu'elles rangent. */
export const LISTES = [
  'categories',
  'notes',
  'budgets',
  'lignes',
  'dictionnaire',
] as const satisfies readonly (keyof Listes)[]

export type NomListe = (typeof LISTES)[number]

export const FORMAT_SAUVEGARDE = 'memome'
export const VERSION_SAUVEGARDE = 1

export interface Sauvegarde extends Listes {
  format: typeof FORMAT_SAUVEGARDE
  version: typeof VERSION_SAUVEGARDE
  exporteLe: Instant
}

/**
 * Tout, y compris ce qui est à la corbeille : une sauvegarde rechargée rend l'appli telle
 * qu'elle était, corbeille comprise.
 */
export function creerSauvegarde(listes: Listes, quand: Moment): Sauvegarde {
  return {
    format: FORMAT_SAUVEGARDE,
    version: VERSION_SAUVEGARDE,
    exporteLe: quand.instant,
    categories: listes.categories,
    notes: listes.notes,
    budgets: listes.budgets,
    lignes: listes.lignes,
    dictionnaire: listes.dictionnaire,
  }
}

/** « memome-2027-01-15.json » */
export const nomDeSauvegarde = (jour: Jour): string => `memome-${jour}.json`

/** Combien d'éléments en tout, corbeille comprise. */
export const nombreDElements = (listes: Partial<Listes>): number =>
  LISTES.reduce((n, l) => n + (listes[l]?.length ?? 0), 0)
