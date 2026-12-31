import { estClassementValide } from '../classement/classer.ts'
import { lireMontant } from '../montants/lecture.ts'
import type { Moment } from './dates.ts'
import { nouvelIdentifiant } from './identifiants.ts'
import type { Classement, CleMois, LigneBudget } from './types.ts'

/** Levée pour une ligne qu'on ne peut pas enregistrer : le champ fautif et ce qu'il faut écrire. */
export class LigneRefusee extends Error {
  readonly champ: 'libelle' | 'valeur'
  constructor(champ: 'libelle' | 'valeur', message: string) {
    super(message)
    this.name = 'LigneRefusee'
    this.champ = champ
  }
}

export interface NouvelleLigne {
  id?: string
  mois: CleMois
  libelle: string
  /** La valeur telle que tapée : « 45 », « 25k », « 59€+50€ ». */
  valeur: string
  classement: Classement
  /** Sa place dans le mois ; 0 par défaut. */
  ordre?: number
}

/** Ce qu'on peut corriger dans une ligne. */
export type ChangementsLigne = Partial<Pick<NouvelleLigne, 'libelle' | 'valeur' | 'classement'>>

/** « 2027-01 » : un mois de 01 à 12. */
export const estMoisValide = (cle: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(cle)

function libelleValide(libelle: string): string {
  const propre = libelle.trim().replace(/\s+/g, ' ')
  if (!propre) throw new LigneRefusee('libelle', 'Écris un libellé.')
  return propre
}

/** Le montant d'une valeur tapée, converti en euros si elle est en FCFA. */
function lireValeur(valeur: string): Pick<LigneBudget, 'valeur' | 'centimes' | 'fcfa'> {
  const propre = valeur.trim()
  const montant = lireMontant(propre)
  if (!montant) {
    throw new LigneRefusee('valeur', 'Écris un montant comme dans tes notes : 45, 25k ou 59€+50€.')
  }
  return { valeur: propre, ...montant }
}

function classementValide(c: Classement): Classement {
  if (!estClassementValide(c)) throw new RangeError(`Classement inconnu : ${c.genre} ${c.groupe}`)
  return { genre: c.genre, groupe: c.groupe }
}

export function creerLigne(champs: NouvelleLigne, quand: Moment): LigneBudget {
  if (!estMoisValide(champs.mois)) throw new RangeError(`Mois invalide : « ${champs.mois} »`)
  return {
    id: champs.id ?? nouvelIdentifiant(),
    mois: champs.mois,
    libelle: libelleValide(champs.libelle),
    ...lireValeur(champs.valeur),
    ...classementValide(champs.classement),
    ordre: champs.ordre ?? 0,
    modifieLe: quand.instant,
    supprimeLe: null,
  }
}

/** Corrige une ligne. Renvoie la même ligne quand rien ne change. */
export function modifierLigne(
  ligne: LigneBudget,
  changements: ChangementsLigne,
  quand: Moment,
): LigneBudget {
  const libelle =
    changements.libelle === undefined ? ligne.libelle : libelleValide(changements.libelle)
  const valeur = changements.valeur === undefined ? ligne : lireValeur(changements.valeur)
  const classement =
    changements.classement === undefined ? ligne : classementValide(changements.classement)
  const identique =
    libelle === ligne.libelle &&
    valeur.valeur === ligne.valeur &&
    classement.genre === ligne.genre &&
    classement.groupe === ligne.groupe
  if (identique) return ligne
  return {
    ...ligne,
    libelle,
    valeur: valeur.valeur,
    centimes: valeur.centimes,
    fcfa: valeur.fcfa,
    genre: classement.genre,
    groupe: classement.groupe,
    modifieLe: quand.instant,
  }
}
