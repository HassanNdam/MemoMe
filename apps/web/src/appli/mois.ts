import { cleMois, type CleMois } from '@memome/core'

const MOIS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
]
const MOIS_COURTS = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
]

/** La clé d'un mois, même hors de 1 à 12 : cleDuMois(2026, 0) donne « 2025-12 ». */
export function cleDuMois(annee: number, mois: number): CleMois {
  const d = new Date(annee, mois - 1, 1)
  return cleMois(d.getFullYear(), d.getMonth() + 1)
}

const numero = (cle: CleMois) => Number(cle.slice(5, 7))

/** « décembre » */
export const nomDuMois = (cle: CleMois) => MOIS[numero(cle) - 1]
/** « Décembre » */
export const NomDuMois = (cle: CleMois) =>
  nomDuMois(cle).charAt(0).toUpperCase() + nomDuMois(cle).slice(1)
/** « déc. » */
export const nomCourtDuMois = (cle: CleMois) => MOIS_COURTS[numero(cle) - 1]

/** « jeudi 31 décembre 2026 » */
export const dateLongue = (jour: string) =>
  new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${jour}T12:00:00Z`))

/** « 1 jour », « 3 jours », « 1 654 lignes » (chiffres groupés à la française) */
export const pluriel = (n: number, un: string, plusieurs: string) =>
  `${n.toLocaleString('fr-FR')} ${n > 1 ? plusieurs : un}`
