import { describe, expect, it } from 'vitest'
import {
  ajouterJours,
  cleMois,
  creerJour,
  ecartEnJours,
  jourDe,
  lireJour,
  moisDe,
  moisPrecedent,
  moisSuivant,
  momentDe,
} from './dates.ts'

describe('jours', () => {
  it('donne le jour local et l’instant UTC d’une date', () => {
    const d = new Date(2027, 0, 5, 23, 30)
    expect(jourDe(d)).toBe('2027-01-05')
    expect(momentDe(d)).toEqual({ instant: d.toISOString(), jour: '2027-01-05' })
    expect(momentDe().jour).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('refuse les jours qui n’existent pas', () => {
    expect(lireJour('2027-02-28')).toEqual({ annee: 2027, mois: 2, jour: 28 })
    expect(lireJour('2027-02-29')).toBeNull()
    expect(lireJour('2028-02-29')).not.toBeNull()
    expect(lireJour('15/01/2027')).toBeNull()
    expect(creerJour(2027, 4, 31)).toBeNull()
    expect(creerJour(2027, 4, 3)).toBe('2027-04-03')
  })

  it('compte les jours d’écart, y compris au passage à l’heure d’été', () => {
    expect(ecartEnJours('2027-01-15', '2027-01-10')).toBe(5)
    expect(ecartEnJours('2027-01-10', '2027-01-15')).toBe(-5)
    expect(ecartEnJours('2027-03-29', '2027-03-27')).toBe(2)
    expect(() => ecartEnJours('demain', '2027-01-01')).toThrow(RangeError)
  })

  it('ajoute des jours en changeant de mois et d’année', () => {
    expect(ajouterJours('2026-12-30', 3)).toBe('2027-01-02')
    expect(ajouterJours('2027-03-01', -1)).toBe('2027-02-28')
  })
})

describe('mois', () => {
  it('fabrique et décale les clés de mois', () => {
    expect(cleMois(2027, 3)).toBe('2027-03')
    expect(moisDe('2027-03-14')).toBe('2027-03')
    expect(moisPrecedent('2027-01')).toBe('2026-12')
    expect(moisSuivant('2026-12')).toBe('2027-01')
    expect(moisSuivant('2027-05')).toBe('2027-06')
  })
})
