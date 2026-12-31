import type { CleMois, Instant, Jour } from './types.ts'

/**
 * Le moment d'une action : l'instant précis (pour la synchronisation) et le jour local
 * de l'appareil (pour les échéances). Les règles le reçoivent en paramètre au lieu de lire
 * l'horloge : elles restent prévisibles et testables.
 */
export interface Moment {
  instant: Instant
  jour: Jour
}

const MS_PAR_JOUR = 86_400_000
const deux = (n: number) => String(n).padStart(2, '0')

/** Le jour local d'une date de l'appareil. */
export function jourDe(date: Date): Jour {
  return `${date.getFullYear()}-${deux(date.getMonth() + 1)}-${deux(date.getDate())}`
}

/** Le moment présent, ou celui d'une date donnée. */
export function momentDe(date: Date = new Date()): Moment {
  return { instant: date.toISOString(), jour: jourDe(date) }
}

/** Découpe un jour « 2027-01-15 », ou renvoie null s'il n'existe pas (31 février…). */
export function lireJour(jour: string): { annee: number; mois: number; jour: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(jour)
  if (!m) return null
  const [annee, mois, j] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const d = new Date(Date.UTC(annee, mois - 1, j))
  if (d.getUTCFullYear() !== annee || d.getUTCMonth() !== mois - 1 || d.getUTCDate() !== j)
    return null
  return { annee, mois, jour: j }
}

/** Fabrique un jour, ou renvoie null s'il n'existe pas. */
export function creerJour(annee: number, mois: number, jour: number): Jour | null {
  const s = `${annee}-${deux(mois)}-${deux(jour)}`
  return lireJour(s) ? s : null
}

function enNombre(jour: Jour): number {
  const p = lireJour(jour)
  if (!p) throw new RangeError(`Jour invalide : « ${jour} »`)
  return Date.UTC(p.annee, p.mois - 1, p.jour) / MS_PAR_JOUR
}

/** Nombre de jours de `reference` à `jour` : négatif si `jour` est passé. */
export function ecartEnJours(jour: Jour, reference: Jour): number {
  return enNombre(jour) - enNombre(reference)
}

export function ajouterJours(jour: Jour, nombre: number): Jour {
  const d = new Date((enNombre(jour) + nombre) * MS_PAR_JOUR)
  return `${d.getUTCFullYear()}-${deux(d.getUTCMonth() + 1)}-${deux(d.getUTCDate())}`
}

export function cleMois(annee: number, mois: number): CleMois {
  return `${annee}-${deux(mois)}`
}

/** Le mois d'un jour : « 2027-01-15 » donne « 2027-01 ». */
export function moisDe(jour: Jour): CleMois {
  return jour.slice(0, 7)
}

function decalerMois(cle: CleMois, pas: number): CleMois {
  const [annee, mois] = cle.split('-').map(Number)
  const total = annee * 12 + (mois - 1) + pas
  return cleMois(Math.floor(total / 12), (total % 12) + 1)
}

export const moisPrecedent = (cle: CleMois): CleMois => decalerMois(cle, -1)
export const moisSuivant = (cle: CleMois): CleMois => decalerMois(cle, 1)
