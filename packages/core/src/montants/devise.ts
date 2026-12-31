import type { Centimes } from '../domaine/types.ts'

/** Parité fixe du franc CFA (XAF / XOF) : 1 € = 655,957 FCFA. */
export const TAUX_FCFA_PAR_EURO = 655.957

/** Convertit un montant en FCFA en euros, arrondi au centime. */
export function fcfaEnEuros(fcfa: number): number {
  return fcfaEnCentimes(fcfa) / 100
}

/** Convertit un montant en FCFA en centimes d'euro. */
export function fcfaEnCentimes(fcfa: number): Centimes {
  return Math.round((fcfa / TAUX_FCFA_PAR_EURO) * 100)
}

/** Convertit des euros (tapés dans un champ, par exemple) en centimes. */
export function eurosEnCentimes(euros: number): Centimes {
  return Math.round(euros * 100)
}
