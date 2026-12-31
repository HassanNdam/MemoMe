import { describe, expect, it } from 'vitest'
import type { Moment } from './dates.ts'
import { LigneRefusee, creerLigne, estMoisValide, modifierLigne } from './lignes.ts'

const QUAND: Moment = { instant: '2027-01-04T09:00:00.000Z', jour: '2027-01-04' }
const PLUS_TARD: Moment = { instant: '2027-01-05T10:00:00.000Z', jour: '2027-01-05' }
const vieCourante = { genre: 'depense', groupe: 1 } as const

describe('créer une ligne', () => {
  it('lit le montant tel que tapé et le convertit', () => {
    const l = creerLigne(
      { mois: '2027-01', libelle: ' Taxi  aéroport ', valeur: ' 25k ', classement: vieCourante },
      QUAND,
    )
    expect(l).toMatchObject({
      mois: '2027-01',
      libelle: 'Taxi aéroport',
      valeur: '25k',
      centimes: 3811,
      fcfa: 25_000,
      genre: 'depense',
      groupe: 1,
      ordre: 0,
      modifieLe: QUAND.instant,
      supprimeLe: null,
    })
    expect(l.id).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('garde l’identifiant donné', () => {
    const l = creerLigne(
      {
        id: 'l1',
        mois: '2027-01',
        libelle: 'Courses',
        valeur: '45',
        classement: vieCourante,
        ordre: 7,
      },
      QUAND,
    )
    expect(l.id).toBe('l1')
    expect(l.ordre).toBe(7)
    expect(l.centimes).toBe(4500)
  })

  it('refuse un libellé vide ou un montant illisible, en nommant le champ', () => {
    const refus = (libelle: string, valeur: string) => {
      try {
        creerLigne({ mois: '2027-01', libelle, valeur, classement: vieCourante }, QUAND)
      } catch (e) {
        return e instanceof LigneRefusee ? e.champ : 'autre'
      }
      return null
    }
    expect(refus('  ', '45')).toBe('libelle')
    expect(refus('Courses', 'beaucoup')).toBe('valeur')
    expect(refus('Courses', '')).toBe('valeur')
  })

  it('refuse un mois ou un classement qui n’existe pas', () => {
    expect(() =>
      creerLigne(
        { mois: '2027-13', libelle: 'Courses', valeur: '45', classement: vieCourante },
        QUAND,
      ),
    ).toThrow(RangeError)
    expect(() =>
      creerLigne(
        {
          mois: '2027-01',
          libelle: 'Courses',
          valeur: '45',
          classement: { genre: 'depense', groupe: 9 },
        },
        QUAND,
      ),
    ).toThrow(RangeError)
  })

  it('reconnaît un mois valide', () => {
    expect(estMoisValide('2027-01')).toBe(true)
    expect(estMoisValide('2027-12')).toBe(true)
    expect(estMoisValide('2027-00')).toBe(false)
    expect(estMoisValide('27-01')).toBe(false)
  })
})

describe('corriger une ligne', () => {
  const ligne = creerLigne(
    { id: 'l1', mois: '2027-01', libelle: 'Zizou', valeur: '25k', classement: vieCourante },
    QUAND,
  )

  it('change le libellé, la valeur et le classement', () => {
    const c = modifierLigne(
      ligne,
      { libelle: 'Zizou école', valeur: '30k', classement: { genre: 'depense', groupe: 3 } },
      PLUS_TARD,
    )
    expect(c).toMatchObject({
      libelle: 'Zizou école',
      valeur: '30k',
      centimes: 4573,
      fcfa: 30_000,
      genre: 'depense',
      groupe: 3,
      modifieLe: PLUS_TARD.instant,
    })
  })

  it('ne touche à rien quand rien ne change', () => {
    expect(modifierLigne(ligne, {}, PLUS_TARD)).toBe(ligne)
    expect(
      modifierLigne(
        ligne,
        { libelle: 'Zizou ', valeur: '25k', classement: vieCourante },
        PLUS_TARD,
      ),
    ).toBe(ligne)
  })

  it('refuse une correction illisible', () => {
    expect(() => modifierLigne(ligne, { valeur: '?' }, PLUS_TARD)).toThrow(LigneRefusee)
    expect(() => modifierLigne(ligne, { libelle: '' }, PLUS_TARD)).toThrow(LigneRefusee)
    expect(() =>
      modifierLigne(ligne, { classement: { genre: 'epargne', groupe: 2 } }, PLUS_TARD),
    ).toThrow(RangeError)
  })
})
