import type { Centimes } from '../domaine/types.ts'

const EUROS_RONDS = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})
const EUROS_AU_CENTIME = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})
const NOMBRE = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

/**
 * Affiche un montant en euros, à la française : « 1 234 € », ou « 1 234,56 € » au centime.
 * Les espaces sont insécables, comme le veut Intl.
 */
export function formaterEuros(centimes: Centimes, auCentime = false): string {
  return (auCentime ? EUROS_AU_CENTIME : EUROS_RONDS).format(centimes / 100)
}

/** Affiche un montant en FCFA : « 25 000 FCFA ». */
export function formaterFcfa(fcfa: number): string {
  return `${NOMBRE.format(fcfa)}\u00a0FCFA`
}
