// Lecture des montants tels qu'ils sont tapés dans les notes :
//   Courses:45        45 €
//   Taxi:25k          25 000 FCFA
//   Terrain:1M100     1 100 000 FCFA
//   Carte:90.000f     90 000 FCFA
//   Sortie:59€+50€    109 €
//   Courses:120€ (max110€)   120 € : la parenthèse est une précision
//   Achat(42€)        42 € : le montant n'est que dans la parenthèse
import type { Centimes } from '../domaine/types.ts'
import { TAUX_FCFA_PAR_EURO } from './devise.ts'

export interface Montant {
  /** Le total en euros, la part en FCFA convertie au taux fixe. */
  centimes: Centimes
  /** La part tapée en FCFA (0 si tout est en euros). */
  fcfa: number
}

export interface LigneLue extends Montant {
  libelle: string
  /** La valeur telle que tapée, après les deux-points. */
  valeur: string
}

/** Un nombre, suivi éventuellement de son unité : €, k (mille FCFA), M (million FCFA), f (FCFA). */
const RE_MONTANT = /(\d+(?:[.,]\d+)*)\s*(€|k8?|K|M\d*|m\d*|f(?![a-z]))?/

type Part = { euros: number } | { fcfa: number }

function lirePart(texte: string): Part | null {
  const m = RE_MONTANT.exec(texte)
  if (!m) return null
  let nombre = m[1]
  const unite = m[2] ?? ''
  if (/^[mM]/.test(unite)) {
    // 1M100 = 1 100 000 : les chiffres après le M sont des milliers
    const millions = Number.parseInt(nombre.replace(/[.,]/g, ''), 10)
    const milliers = unite.slice(1)
    return {
      fcfa:
        millions * 1_000_000 +
        (milliers ? Number.parseInt((milliers + '000').slice(0, 3), 10) * 1000 : 0),
    }
  }
  if (/^[kK]/.test(unite)) return { fcfa: Number.parseFloat(nombre.replace(',', '.')) * 1000 }
  if (unite === 'f') return { fcfa: Number.parseFloat(nombre.replace(/[.,]/g, '')) }
  // 1.234,56 : seul le dernier séparateur est la virgule des centimes
  if ((nombre.match(/[.,]/g) ?? []).length > 1) nombre = nombre.replace(/[.,](?=.*[.,])/g, '')
  return { euros: Number.parseFloat(nombre.replace(',', '.')) }
}

/** Découpe aux « + » qui ne sont pas entre parenthèses. */
function decouperPlus(valeur: string): string[] {
  const parts: string[] = []
  let profondeur = 0
  let courante = ''
  for (const c of valeur) {
    if (c === '(') profondeur++
    else if (c === ')') profondeur = Math.max(0, profondeur - 1)
    if (c === '+' && profondeur === 0) {
      parts.push(courante)
      courante = ''
    } else courante += c
  }
  parts.push(courante)
  return parts
}

/** Lit la valeur d'une ligne (« 25k », « 59€+50€ »…), ou renvoie null s'il n'y a pas de montant. */
export function lireMontant(valeur: string): Montant | null {
  let euros = 0
  let fcfa = 0
  let trouve = false
  for (const part of decouperPlus(valeur)) {
    let dehors = part.replace(/\(.*?\)/g, '')
    if (dehors.includes(':')) dehors = dehors.split(':').slice(1).join(':')
    const dedans = (part.match(/\((.*?)\)/g) ?? []).join(' ')
    // Le montant est hors des parenthèses ; sinon dedans, sauf si c'est un « max »
    const lu = lirePart(dehors) ?? (/max/i.test(dedans) ? null : lirePart(part))
    if (!lu) continue
    trouve = true
    if ('fcfa' in lu) fcfa += lu.fcfa
    else euros += lu.euros
  }
  if (!trouve) return null
  return {
    centimes: Math.round((euros + fcfa / TAUX_FCFA_PAR_EURO) * 100),
    fcfa: Math.round(fcfa),
  }
}

/** Retire les marques invisibles que les notes de l'iPhone glissent dans le texte. */
export function nettoyer(texte: string): string {
  return texte.replace(/[\u200e\u200f\u00a0]/g, ' ').trim()
}

/**
 * Lit une ligne « Libellé:montant » (ou « Libellé montant »).
 * Renvoie null quand la ligne n'a pas de libellé ou pas de montant.
 */
export function lireLigne(texte: string): LigneLue | null {
  const propre = nettoyer(texte).replace(/^[-•*\s]+/, '')
  if (!propre) return null
  let libelle: string
  let valeur: string
  const i = propre.indexOf(':')
  if (i > 0) {
    libelle = propre.slice(0, i)
    valeur = propre.slice(i + 1)
  } else {
    const m = /^(.*?)\s+(€?\s*\d.*)$/.exec(propre)
    if (!m) return null
    libelle = m[1]
    valeur = m[2]
  }
  const montant = lireMontant(valeur)
  if (!montant || !libelle.trim()) return null
  return { libelle: libelle.trim(), valeur: valeur.trim(), ...montant }
}
