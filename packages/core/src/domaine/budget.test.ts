import { describe, expect, it } from 'vitest'
import { changerCible, changerEpargne, creerBudget, prevuParMois } from './budget.ts'
import type { Moment } from './dates.ts'

const quand: Moment = { instant: '2027-01-01T08:00:00.000Z', jour: '2027-01-01' }

describe('budget', () => {
  it('crée un budget vide pour une année', () => {
    const b = creerBudget({ annee: 2027 }, quand)
    expect(b).toMatchObject({
      // Le même identifiant sur tous les appareils : pas deux budgets 2027 après la synchro.
      id: 'budget-2027',
      titre: 'Budget 2027',
      cibles: [0, 0, 0, 0, 0],
      epargne: 0,
      archive: false,
    })
    expect(prevuParMois(b)).toBe(0)
  })

  it('additionne le prévu par mois', () => {
    const b = creerBudget(
      { annee: 2027, cibles: [60_000, 20_000, 15_000, 30_000, 10_000], epargne: 30_000 },
      quand,
    )
    expect(prevuParMois(b)).toBe(135_000)
    expect(prevuParMois(changerCible(b, 2, 25_000, quand))).toBe(145_000)
    expect(changerEpargne(b, 40_000, quand).epargne).toBe(40_000)
  })

  it('refuse les montants faux et les groupes qui n’existent pas', () => {
    expect(() => creerBudget({ annee: 2027, cibles: [1, 2] }, quand)).toThrow(/5 cibles/)
    expect(() => creerBudget({ annee: 2027, epargne: 10.5 }, quand)).toThrow(RangeError)
    const b = creerBudget({ annee: 2027 }, quand)
    expect(() => changerCible(b, 7, 100, quand)).toThrow(/groupe/)
    expect(() => changerCible(b, 0, -1, quand)).toThrow(RangeError)
  })
})
