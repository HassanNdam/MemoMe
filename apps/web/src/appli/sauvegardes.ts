import { ajouterJours, type Jour } from '@memome/core'
import { dateLongue } from './mois.ts'

/*
 * Les sauvegardes et les rappels, tels que l'API les décrit (ADR-09) : GET /backups et GET /rappels.
 * Avec ?demo, des exemples inventés les remplacent : rien ne part au serveur.
 */

export interface Sauvegarde {
  id: number
  le: string
  declenchee: 'nuit' | 'manuelle' | 'restauration'
  taille: number | null
  elements: number | null
  serveur: 'ok' | 'echec'
  /** null : Google Drive n'était pas relié. */
  google: 'ok' | 'echec' | null
  erreur: string | null
}

export interface EtatSauvegardes {
  /** La clé de chiffrement est réglée sur le serveur : sans elle, aucune sauvegarde. */
  cle: boolean
  /** L'heure de la sauvegarde de nuit, heure du compte. */
  heure: string
  sauvegardes: Sauvegarde[]
  google: {
    configure: boolean
    relie: boolean
    email: string | null
    dossier: string
    erreur: string | null
  }
  raccourci: { actif: boolean; creeLe: string | null; dernierUsage: string | null }
}

/** Ce que la sauvegarde contient face au compte aujourd'hui : l'aperçu avant de remplacer. */
export interface Comptes {
  notes: number
  corbeille: number
  categories: number
  budgets: number
  lignes: number
}

export interface Apercu {
  exporteLe: string | null
  sauvegarde: Comptes
  actuel: Comptes
}

export interface EtatRappels {
  email: boolean
  heure: string
  fuseau: string
  /** L'adresse du compte, où part l'e-mail. */
  adresse: string
  notifications: {
    configurees: boolean
    cle: string | null
    abonne: boolean
    appareils: number
  }
}

const deux = (n: number) => String(n).padStart(2, '0')
const jourLocal = (d: Date): Jour =>
  `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`

/** Espace insécable : « 21 h 02 » ne se coupe jamais en fin de ligne. */
const NB = '\u00a0'

/** « 3 h 00 », « 21 h 02 » */
export const heureEnClair = (hhmm: string) => {
  const [h, m] = hhmm.split(':')
  return `${Number(h)}${NB}h${NB}${m}`
}

const heureDe = (d: Date) => `${d.getHours()}${NB}h${NB}${deux(d.getMinutes())}`

/**
 * « cette nuit à 3 h 00 » (avant 6 h, aujourd'hui), « aujourd’hui à 14 h 10 », « hier à 21 h 02 »,
 * sinon « vendredi 1 janvier à 3 h 00 » (l'année seulement si ce n'est pas celle-ci).
 */
export function instantEnClair(instant: string, aujourdhui: Jour): string {
  const d = new Date(instant)
  const jour = jourLocal(d)
  const heure = heureDe(d)
  if (jour === aujourdhui) return `${d.getHours() < 6 ? 'cette nuit' : 'aujourd’hui'} à ${heure}`
  if (jour === ajouterJours(aujourdhui, -1)) return `hier à ${heure}`
  const date = dateLongue(jour)
  return `${jour.slice(0, 4) === aujourdhui.slice(0, 4) ? date.replace(/ \d{4}$/, '') : date} à ${heure}`
}

const JOUR_COURT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

/**
 * Pour la liste des sauvegardes, qui tient sur un téléphone : « Cette nuit, 3 h 00 »,
 * « Hier, 3 h 00 », « Jeu. 31 déc., 3 h 00 ». Sans l'année : on n'en garde que 30 jours.
 */
export function instantCourt(instant: string, aujourdhui: Jour): string {
  const d = new Date(instant)
  const jour = jourLocal(d)
  const quand =
    jour === aujourdhui
      ? d.getHours() < 6
        ? 'Cette nuit'
        : 'Aujourd’hui'
      : jour === ajouterJours(aujourdhui, -1)
        ? 'Hier'
        : JOUR_COURT.format(d).replace(/^./, (c) => c.toUpperCase())
  return `${quand}, ${heureDe(d)}`
}

/** « 79 Ko », « 1,2 Mo » */
export function tailleEnClair(octets: number): string {
  if (octets < 1024) return `${octets} octets`
  if (octets < 1024 * 1024) return `${Math.round(octets / 1024)} Ko`
  return `${(octets / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`
}

/** Les exemples de ?demo : une semaine de nuits, Google Drive relié, une nuit sans Drive. */
export function sauvegardesDemo(maintenant = new Date()): EtatSauvegardes {
  const nuit = (jours: number, minutes = 0) => {
    const d = new Date(maintenant)
    d.setDate(d.getDate() - jours)
    d.setHours(3, minutes, 0, 0)
    return d.toISOString()
  }
  const sauvegardes: Sauvegarde[] = Array.from({ length: 7 }, (_, i) => ({
    id: 100 - i,
    le: nuit(maintenant.getHours() < 3 ? i + 1 : i),
    declenchee: 'nuit',
    taille: 81_000 - i * 350,
    elements: 2_340 - i * 6,
    serveur: 'ok',
    google: i === 3 ? 'echec' : 'ok',
    erreur: i === 3 ? 'Google Drive : Google Drive ne répond pas.' : null,
  }))
  return {
    cle: true,
    heure: '03:00',
    sauvegardes,
    google: {
      configure: true,
      relie: true,
      email: 'moi@exemple.fr',
      dossier: 'MemoMe',
      erreur: null,
    },
    raccourci: { actif: true, creeLe: nuit(12), dernierUsage: nuit(1, 18 * 60 + 2) },
  }
}

export const APERCU_DEMO: Apercu = {
  exporteLe: null,
  sauvegarde: { notes: 58, corbeille: 2, categories: 9, budgets: 6, lignes: 2_231 },
  actuel: { notes: 60, corbeille: 1, categories: 10, budgets: 6, lignes: 2_248 },
}

export function rappelsDemo(): EtatRappels {
  return {
    email: true,
    heure: '07:30',
    fuseau: 'Europe/Paris',
    adresse: 'moi@exemple.fr',
    notifications: { configurees: true, cle: null, abonne: false, appareils: 1 },
  }
}
