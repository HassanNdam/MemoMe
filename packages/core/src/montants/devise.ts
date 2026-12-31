/** Parité fixe du franc CFA (XAF / XOF) : 1 € = 655,957 FCFA. */
export const TAUX_FCFA_PAR_EURO = 655.957

/** Convertit un montant en FCFA en euros, arrondi au centime. */
export function fcfaEnEuros(fcfa: number): number {
  return Math.round((fcfa / TAUX_FCFA_PAR_EURO) * 100) / 100
}
