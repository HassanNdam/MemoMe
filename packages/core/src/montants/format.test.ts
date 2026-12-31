import { describe, expect, it } from 'vitest'
import { eurosEnCentimes, fcfaEnCentimes } from './devise.ts'
import { formaterEuros, formaterFcfa } from './format.ts'

// Intl met des espaces insécables : on les remplace pour lire les attentes facilement
const lisible = (s: string) => s.replace(/[\u202f\u00a0]/g, ' ')

describe('conversions', () => {
  it('passe des FCFA et des euros aux centimes', () => {
    expect(fcfaEnCentimes(25_000)).toBe(3811)
    expect(eurosEnCentimes(20.4)).toBe(2040)
    expect(eurosEnCentimes(0.1 + 0.2)).toBe(30)
  })
})

describe('formats', () => {
  it('affiche les euros à la française', () => {
    expect(lisible(formaterEuros(123456))).toBe('1 235 €')
    expect(lisible(formaterEuros(123456, true))).toBe('1 234,56 €')
    expect(lisible(formaterEuros(4500, true))).toBe('45 €')
    expect(lisible(formaterEuros(1250, true))).toBe('12,50 €')
    expect(lisible(formaterEuros(-3811, true))).toBe('-38,11 €')
    expect(lisible(formaterEuros(-3811))).toBe('-38 €')
  })

  it('affiche les FCFA', () => {
    expect(lisible(formaterFcfa(1_100_000))).toBe('1 100 000 FCFA')
  })
})
