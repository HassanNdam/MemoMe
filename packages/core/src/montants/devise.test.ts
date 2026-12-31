import { describe, expect, it } from 'vitest'
import { TAUX_FCFA_PAR_EURO, fcfaEnEuros } from './devise.ts'

describe('fcfaEnEuros', () => {
  it('utilise la parité fixe', () => {
    expect(TAUX_FCFA_PAR_EURO).toBe(655.957)
    expect(fcfaEnEuros(655.957)).toBe(1)
  })

  it('arrondit au centime', () => {
    // « Zizou:25k » dans les notes : 25 000 FCFA
    expect(fcfaEnEuros(25_000)).toBe(38.11)
    expect(fcfaEnEuros(110_000)).toBe(167.69)
  })

  it('renvoie 0 pour 0', () => {
    expect(fcfaEnEuros(0)).toBe(0)
  })
})
