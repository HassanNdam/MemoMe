import { describe, expect, it } from 'vitest'
import type { Moment } from '../domaine/dates.ts'
import type { Genre, MotAppris } from '../domaine/types.ts'
import { classer } from './classer.ts'
import { dictionnaireDe, idMotAppris, retenir, rubriqueApprise } from './dictionnaire.ts'

const QUAND: Moment = { instant: '2027-01-04T09:00:00.000Z', jour: '2027-01-04' }
const PLUS_TARD: Moment = { instant: '2027-01-05T09:00:00.000Z', jour: '2027-01-05' }

const ligne = (
  libelle: string,
  genre: Genre,
  groupe: number,
  mois = '2027-01',
  modifieLe = '',
) => ({
  libelle,
  genre,
  groupe,
  mois,
  modifieLe: modifieLe || QUAND.instant,
  supprimeLe: null as string | null,
})

describe('retenir une correction', () => {
  it('range les entrées et mouvements d’un côté, dépenses et épargne de l’autre', () => {
    expect(rubriqueApprise({ genre: 'entree', groupe: 1 })).toBe('entree')
    expect(rubriqueApprise({ genre: 'mouvement', groupe: 0 })).toBe('entree')
    expect(rubriqueApprise({ genre: 'depense', groupe: 3 })).toBe('depense')
    expect(rubriqueApprise({ genre: 'epargne', groupe: 0 })).toBe('depense')
  })

  it('donne au mot un identifiant fait de sa rubrique et de sa clé', () => {
    const m = retenir('Zizou (école)', { genre: 'depense', groupe: 3 }, QUAND)
    expect(m).toEqual({
      id: 'depense:zizou',
      rubrique: 'depense',
      cle: 'zizou',
      genre: 'depense',
      groupe: 3,
      modifieLe: QUAND.instant,
      supprimeLe: null,
    })
    expect(idMotAppris('entree', 'paris')).toBe('entree:paris')
  })

  it('ne retient rien d’un libellé sans lettre ni chiffre', () => {
    expect(retenir('— !', { genre: 'depense', groupe: 1 }, QUAND)).toBeNull()
  })

  it('refuse un classement inconnu', () => {
    expect(() => retenir('Zizou', { genre: 'entree', groupe: 7 }, QUAND)).toThrow(RangeError)
  })
})

describe('le dictionnaire de l’appareil', () => {
  it('apprend des lignes déjà notées : le plus fréquent, puis le plus récent', () => {
    const d = dictionnaireDe(
      [
        ligne('Zizou', 'depense', 1, '2026-11'),
        ligne('Zizou', 'depense', 1, '2026-12'),
        ligne('Zizou', 'depense', 3, '2027-01'),
        ligne('Garage', 'depense', 4, '2026-12'),
        ligne('Garage', 'depense', 1, '2027-01'),
      ],
      [],
    )
    expect(classer('Zizou', { dictionnaire: d })).toEqual({ genre: 'depense', groupe: 1 })
    expect(classer('Garage', { dictionnaire: d })).toEqual({ genre: 'depense', groupe: 1 })
  })

  it('oublie les lignes à la corbeille', () => {
    const jetee = { ...ligne('Zizou', 'depense', 3), supprimeLe: QUAND.instant }
    const d = dictionnaireDe([jetee], [])
    expect(d.depense?.zizou).toBeUndefined()
  })

  it('fait passer une correction devant toutes les anciennes lignes', () => {
    const anciennes = Array.from({ length: 10 }, (_, i) =>
      ligne('Zizou', 'depense', 1, `2026-${String(i + 1).padStart(2, '0')}`),
    )
    const mot = retenir('Zizou', { genre: 'depense', groupe: 3 }, QUAND) as MotAppris
    const d = dictionnaireDe(anciennes, [mot])
    expect(classer('Zizou', { dictionnaire: d })).toEqual({ genre: 'depense', groupe: 3 })
    expect(classer('zizou', { rubrique: 'depense', dictionnaire: d })).toEqual({
      genre: 'depense',
      groupe: 3,
    })
  })

  it('garde « Paris » gain dans les entrées et mise dans les dépenses', () => {
    const gain = retenir('Paris', { genre: 'entree', groupe: 4 }, QUAND) as MotAppris
    const mise = retenir('Paris', { genre: 'depense', groupe: 2 }, PLUS_TARD) as MotAppris
    const d = dictionnaireDe([], [mise, gain])
    expect(classer('Paris', { rubrique: 'entree', dictionnaire: d })).toEqual({
      genre: 'entree',
      groupe: 4,
    })
    expect(classer('Paris', { rubrique: 'depense', dictionnaire: d })).toEqual({
      genre: 'depense',
      groupe: 2,
    })
    // Sans rubrique : la dernière correction
    expect(classer('Paris', { dictionnaire: d })).toEqual({ genre: 'depense', groupe: 2 })
  })

  it('ignore une correction effacée', () => {
    const mot = retenir('Zizou', { genre: 'depense', groupe: 3 }, QUAND) as MotAppris
    const d = dictionnaireDe(
      [ligne('Zizou', 'depense', 1)],
      [{ ...mot, supprimeLe: QUAND.instant }],
    )
    expect(classer('Zizou', { dictionnaire: d })).toEqual({ genre: 'depense', groupe: 1 })
  })
})
