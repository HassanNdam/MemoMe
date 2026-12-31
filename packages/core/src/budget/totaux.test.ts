import { describe, expect, it } from 'vitest'
import { creerBudget } from '../domaine/budget.ts'
import type { Genre } from '../domaine/types.ts'
import {
  anneeFaceAuBudget,
  comparer,
  groupeQuiDepasseLePlus,
  moisFaceAuBudget,
  plusGrossesDepenses,
  regrouperParMois,
  totauxDeLAnnee,
  totauxDuMois,
} from './totaux.ts'

const l = (mois: string, genre: Genre, groupe: number, centimes: number, supprimeLe = null) => ({
  mois,
  genre,
  groupe,
  centimes,
  supprimeLe,
})

const JANVIER = [
  l('2027-01', 'entree', 0, 180_000),
  l('2027-01', 'entree', 1, 30_000),
  l('2027-01', 'depense', 0, 60_000),
  l('2027-01', 'depense', 1, 12_010),
  l('2027-01', 'depense', 1, 1_524),
  l('2027-01', 'depense', 3, 7_622),
  l('2027-01', 'epargne', 0, 20_000),
  l('2027-01', 'mouvement', 0, 50_000),
]

describe('totauxDuMois', () => {
  it('additionne au centime, par genre, groupe et type d’entrée', () => {
    const t = totauxDuMois(JANVIER)
    expect(t).toEqual({
      entrees: 210_000,
      depenses: 81_156,
      epargne: 20_000,
      mouvements: 50_000,
      parGroupe: [60_000, 13_534, 0, 7_622, 0],
      parTypeEntree: [180_000, 30_000, 0, 0, 0],
      reste: 108_844,
      nombreLignes: 8,
    })
  })

  it('ne compte ni les mouvements dans le reste, ni les lignes à la corbeille', () => {
    const t = totauxDuMois([
      l('2027-01', 'mouvement', 0, 99_999),
      { ...l('2027-01', 'depense', 2, 5_000), supprimeLe: '2027-01-03T10:00:00.000Z' },
    ])
    expect(t).toMatchObject({ reste: 0, depenses: 0, mouvements: 99_999, nombreLignes: 1 })
  })

  it('donne des zéros pour un mois vide', () => {
    expect(totauxDuMois([])).toMatchObject({ depenses: 0, reste: 0, nombreLignes: 0 })
  })
})

describe('totauxDeLAnnee', () => {
  const lignes = [
    ...JANVIER,
    l('2027-03', 'depense', 1, 10_001),
    l('2027-03', 'epargne', 0, 10_000),
    l('2026-12', 'depense', 1, 1_000_000), // une autre année : ignorée
  ]
  const t = totauxDeLAnnee(2027, lignes)

  it('additionne les 12 mois', () => {
    expect(t.mois).toHaveLength(12)
    expect(t.mois[1].nombreLignes).toBe(0)
    expect(t).toMatchObject({
      annee: 2027,
      depenses: 91_157,
      epargne: 30_000,
      entrees: 210_000,
      reste: 88_843,
      mouvements: 50_000,
      parGroupe: [60_000, 23_535, 0, 7_622, 0],
      parTypeEntree: [180_000, 30_000, 0, 0, 0],
    })
  })

  it('fait les moyennes sur les seuls mois notés', () => {
    expect(t.moisNotes).toBe(2)
    expect(t.moyenneParGroupe).toEqual([30_000, 11_768, 0, 3_811, 0])
    expect(t.moyenneDepenses).toBe(45_579)
    expect(t.moyenneEpargne).toBe(15_000)
  })

  it('donne des moyennes nulles pour une année vide', () => {
    expect(totauxDeLAnnee(2030, lignes)).toMatchObject({ moisNotes: 0, moyenneDepenses: 0 })
  })

  it('range les lignes par mois', () => {
    expect([...regrouperParMois(lignes).keys()]).toEqual(['2027-01', '2027-03', '2026-12'])
  })
})

describe('face au budget', () => {
  const quand = { instant: '2027-01-01T00:00:00.000Z', jour: '2027-01-01' }
  const budget = creerBudget(
    { annee: 2027, cibles: [70_000, 30_000, 20_000, 40_000, 10_000], epargne: 50_000 },
    quand,
  )

  it('compare le réel au prévu', () => {
    expect(comparer(12_000, 10_000)).toEqual({
      reel: 12_000,
      prevu: 10_000,
      ecart: 2_000,
      part: 1.2,
      depasse: true,
    })
    expect(comparer(5_000, 0)).toMatchObject({ part: null, depasse: false })
  })

  it('compare un mois à son budget, groupe par groupe', () => {
    const face = moisFaceAuBudget(totauxDuMois(JANVIER), budget)
    expect(face.groupes.map((c) => c.depasse)).toEqual([false, false, false, false, false])
    expect(face.total).toMatchObject({ reel: 81_156, prevu: 170_000, depasse: false })
    expect(face.epargne).toMatchObject({ reel: 20_000, prevu: 50_000 })
    expect(groupeQuiDepasseLePlus(face)).toBeNull()
  })

  it('compare la moyenne de l’année et trouve le groupe qui dépasse le plus', () => {
    const lignes = [
      l('2027-01', 'depense', 2, 30_000), // sorties : 10 000 au-dessus
      l('2027-01', 'depense', 4, 15_000), // projets : 5 000 au-dessus
      l('2027-01', 'depense', 0, 70_000),
    ]
    const face = anneeFaceAuBudget(totauxDeLAnnee(2027, lignes), budget)
    expect(face.groupes[2]).toMatchObject({ ecart: 10_000, depasse: true })
    expect(groupeQuiDepasseLePlus(face)).toBe(2)
  })
})

describe('plusGrossesDepenses', () => {
  it('donne les dépenses les plus grosses, sans les entrées ni la corbeille', () => {
    const lignes = [
      ...JANVIER,
      { ...l('2027-01', 'depense', 2, 900_000), supprimeLe: '2027-01-02T00:00:00.000Z' },
    ]
    expect(plusGrossesDepenses(lignes).map((x) => x.centimes)).toEqual([60_000, 12_010, 7_622])
    expect(plusGrossesDepenses(lignes, 1)).toHaveLength(1)
  })
})
