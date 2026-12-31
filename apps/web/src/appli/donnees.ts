import {
  categoriesFixes,
  dansLOrdre,
  momentDe,
  type Categorie,
  type CleMois,
  type Jour,
  type Note,
} from '@memome/core'
import { createContext, use } from 'react'
import type { Donnees } from './stockage/depot.ts'
import type { Actions } from './stockage/magasin.ts'

/** Tout ce que l'appli affiche : lu dans IndexedDB (Dexie), ou en mémoire avec ?demo. */
export type { Donnees }

export interface EtatDonnees extends Donnees {
  /** Le jour de l'appareil : les échéances et le mois en cours en dépendent. */
  aujourdhui: Jour
  /** true quand l'appli montre les données d'exemple (?demo dans l'adresse). */
  demo: boolean
}

export const donneesVides = (): Donnees => ({
  categories: categoriesFixes(momentDe()),
  notes: [],
  budgets: [],
  lignes: [],
  dictionnaire: [],
})

const CLE_DEMO = 'memome-demo'

/**
 * Les données d'exemple s'allument avec ?demo dans l'adresse et restent le temps de l'onglet ;
 * ?demo=0 les éteint. Elles sont inventées : aucune donnée personnelle dans le dépôt.
 */
export function demoDemandee(): boolean {
  try {
    const p = new URLSearchParams(location.search).get('demo')
    if (p !== null) {
      if (p === '0') sessionStorage.removeItem(CLE_DEMO)
      else sessionStorage.setItem(CLE_DEMO, '1')
    }
    return sessionStorage.getItem(CLE_DEMO) === '1'
  } catch {
    return false
  }
}

export function useDonnees(): EtatDonnees {
  const d = use(ContexteDonnees)
  if (!d) throw new Error('useDonnees doit être appelé sous <FournisseurDonnees>')
  return d
}

export const ContexteDonnees = createContext<EtatDonnees | null>(null)

export const ContexteActions = createContext<Actions | null>(null)

/** Tout ce qui change les données : noter, enregistrer une note, ranger les catégories… */
export function useActions(): Actions {
  const a = use(ContexteActions)
  if (!a) throw new Error('useActions doit être appelé sous <FournisseurDonnees>')
  return a
}

/* ---------- Lectures ---------- */

const vivant = (e: { supprimeLe: string | null }) => !e.supprimeLe

export const categoriesVisibles = (d: Donnees) => dansLOrdre(d.categories)

export const trouverCategorie = (d: Donnees, id: string) =>
  d.categories.find((c) => c.id === id && vivant(c))

/** La catégorie d'une note, ou une catégorie neutre si elle a disparu. */
export const categorieDe = (d: Donnees, note: Note): Pick<Categorie, 'id' | 'nom' | 'couleur'> =>
  trouverCategorie(d, note.categorieId) ?? {
    id: note.categorieId,
    nom: 'Sans catégorie',
    couleur: '#8A857C',
  }

/** Les notes en usage : ni à la corbeille, ni archivées. */
export const notesVivantes = (d: Donnees) => d.notes.filter((n) => vivant(n) && !n.archive)

export const notesDe = (d: Donnees, categorieId: string) =>
  d.notes.filter((n) => vivant(n) && n.categorieId === categorieId)

export const trouverNote = (d: Donnees, id: string) => d.notes.find((n) => n.id === id && vivant(n))

/** Les plus récemment modifiées d'abord. */
export const parModification = (notes: readonly Note[]) =>
  notes.toSorted((a, b) => b.modifieLe.localeCompare(a.modifieLe) || a.titre.localeCompare(b.titre))

export const budgetDe = (d: Donnees, annee: number) =>
  d.budgets.find((b) => b.annee === annee && vivant(b))

/** Les lignes d'un mois, dans l'ordre où elles ont été notées. */
export const lignesDu = (d: Donnees, mois: CleMois) =>
  d.lignes
    .filter((l) => l.mois === mois && vivant(l))
    .toSorted((a, b) => a.ordre - b.ordre || a.id.localeCompare(b.id))

/** Une année dont le budget est archivé : ses lignes sont en lecture seule. */
export const anneeArchivee = (d: Donnees, annee: number) =>
  d.budgets.some((b) => b.annee === annee && b.archive && vivant(b))

/** La première ligne de texte, ou les deux premières cases : ce qu'on lit sous un titre. */
export function extrait(note: Note): string {
  const ligne = note.texte.split('\n').find((l) => l.trim())
  if (ligne) return ligne.trim()
  return note.cases
    .slice(0, 2)
    .map((c) => c.texte)
    .join(' · ')
}
