import type { Centimes } from '../domaine/types.ts'

const EUROS_RONDS = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})
const EUROS_AU_CENTIME = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const NOMBRE = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

/**
 * Affiche un montant en euros, à la française : « 1 234 € », ou « 1 234,56 € » au centime.
 * Au centime, un montant rond reste « 45 € », et 12,50 € ne s'écrit pas « 12,5 € ».
 * Les espaces sont insécables, comme le veut Intl.
 */
export function formaterEuros(centimes: Centimes, auCentime = false): string {
  const centimesVisibles = auCentime && centimes % 100 !== 0
  return (centimesVisibles ? EUROS_AU_CENTIME : EUROS_RONDS).format(centimes / 100)
}

/** Affiche un montant en FCFA : « 25 000 FCFA ». */
export function formaterFcfa(fcfa: number): string {
  return `${NOMBRE.format(fcfa)}\u00a0FCFA`
}
