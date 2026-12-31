import { ecartEnJours, lireJour } from '../domaine/dates.ts'
import type { Jour, Note } from '../domaine/types.ts'

/** Les groupes de l'écran Échéances. « Cette semaine » couvre aujourd'hui et les 7 jours qui suivent. */
export type Periode = 'en-retard' | 'cette-semaine' | 'ce-mois-ci' | 'plus-tard'

export const PERIODES: readonly { id: Periode; nom: string }[] = [
  { id: 'en-retard', nom: 'En retard' },
  { id: 'cette-semaine', nom: 'Cette semaine' },
  { id: 'ce-mois-ci', nom: 'Ce mois-ci' },
  { id: 'plus-tard', nom: 'Plus tard' },
]

export function periodeEcheance(echeance: Jour, aujourdhui: Jour): Periode {
  const jours = ecartEnJours(echeance, aujourdhui)
  if (jours < 0) return 'en-retard'
  if (jours <= 7) return 'cette-semaine'
  if (jours <= 31) return 'ce-mois-ci'
  return 'plus-tard'
}

/** Une note compte pour les échéances si elle en a une, n'est pas faite, ni archivée, ni à la corbeille. */
export function aSuivre(note: Note): note is Note & { echeance: Jour } {
  return note.echeance !== null && note.statut !== 'fait' && !note.archive && !note.supprimeLe
}

export function estEnRetard(note: Note, aujourdhui: Jour): boolean {
  return aSuivre(note) && ecartEnJours(note.echeance, aujourdhui) < 0
}

/** Les notes à suivre, rangées par période et triées par date. */
export function regrouperParEcheance(
  notes: readonly Note[],
  aujourdhui: Jour,
): Record<Periode, Note[]> {
  const groupes: Record<Periode, Note[]> = {
    'en-retard': [],
    'cette-semaine': [],
    'ce-mois-ci': [],
    'plus-tard': [],
  }
  const aTrier = notes.filter(aSuivre).toSorted((a, b) => a.echeance.localeCompare(b.echeance))
  for (const n of aTrier) groupes[periodeEcheance(n.echeance, aujourdhui)].push(n)
  return groupes
}

/** « Bientôt » sur l'accueil : les échéances d'aujourd'hui aux `jours` suivants, retards compris. */
export function bientot(notes: readonly Note[], aujourdhui: Jour, jours = 7): Note[] {
  return notes
    .filter(aSuivre)
    .filter((n) => ecartEnJours(n.echeance, aujourdhui) <= jours)
    .toSorted((a, b) => a.echeance.localeCompare(b.echeance))
}

const JOUR_MOIS = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})
const JOUR_MOIS_AN = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

/** « 15 janv. », avec l'année si ce n'est pas celle d'aujourd'hui. */
export function formaterJour(jour: Jour, aujourdhui: Jour): string {
  const j = lireJour(jour)
  if (!j) throw new RangeError(`Jour invalide : « ${jour} »`)
  const date = new Date(Date.UTC(j.annee, j.mois - 1, j.jour))
  return (j.annee === lireJour(aujourdhui)?.annee ? JOUR_MOIS : JOUR_MOIS_AN).format(date)
}

/**
 * Ce que dit la puce d'échéance : « En retard · 3 janv. », « Aujourd'hui », « Demain »,
 * « Dans 4 jours », ou la date. En version courte, « En retard · » est omis.
 */
export function libelleEcheance(echeance: Jour, aujourdhui: Jour, court = false): string {
  const jours = ecartEnJours(echeance, aujourdhui)
  const date = formaterJour(echeance, aujourdhui)
  if (jours < 0) return court ? date : `En retard · ${date}`
  if (jours === 0) return 'Aujourd’hui'
  if (jours === 1) return 'Demain'
  if (jours <= 7) return `Dans ${jours} jours`
  return date
}
