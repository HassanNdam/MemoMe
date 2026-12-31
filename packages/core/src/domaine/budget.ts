import { GROUPES_DEPENSES } from './constantes.ts'
import type { Moment } from './dates.ts'
import { nouvelIdentifiant } from './identifiants.ts'
import type { Budget, Centimes } from './types.ts'

export interface NouveauBudget {
  id?: string
  annee: number
  titre?: string
  cibles?: Centimes[]
  epargne?: Centimes
}

function verifierMontant(montant: number): Centimes {
  if (!Number.isInteger(montant) || montant < 0) {
    throw new RangeError(`Montant invalide : ${montant} (centimes entiers, positifs)`)
  }
  return montant
}

function verifierCibles(cibles: readonly Centimes[]): Centimes[] {
  if (cibles.length !== GROUPES_DEPENSES.length) {
    throw new RangeError(`Il faut ${GROUPES_DEPENSES.length} cibles, une par groupe de dépenses`)
  }
  return cibles.map(verifierMontant)
}

export function creerBudget(champs: NouveauBudget, quand: Moment): Budget {
  return {
    id: champs.id ?? nouvelIdentifiant(),
    annee: champs.annee,
    titre: champs.titre ?? `Budget ${champs.annee}`,
    cibles: verifierCibles(champs.cibles ?? GROUPES_DEPENSES.map(() => 0)),
    epargne: verifierMontant(champs.epargne ?? 0),
    archive: false,
    modifieLe: quand.instant,
    supprimeLe: null,
  }
}

/** Change ce qui est prévu par mois pour un groupe de dépenses. */
export function changerCible(
  budget: Budget,
  groupe: number,
  montant: Centimes,
  quand: Moment,
): Budget {
  if (!(groupe in GROUPES_DEPENSES)) throw new RangeError(`Pas de groupe n° ${groupe}`)
  const cibles = budget.cibles.map((c, i) => (i === groupe ? verifierMontant(montant) : c))
  return { ...budget, cibles, modifieLe: quand.instant }
}

export function changerEpargne(budget: Budget, montant: Centimes, quand: Moment): Budget {
  return { ...budget, epargne: verifierMontant(montant), modifieLe: quand.instant }
}

/** Le total des dépenses prévues par mois. */
export function prevuParMois(budget: Budget): Centimes {
  return budget.cibles.reduce((s, c) => s + c, 0)
}
