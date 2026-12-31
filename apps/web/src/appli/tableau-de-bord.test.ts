import { describe, expect, it } from 'vitest'
import { donneesDemo } from './demo.ts'
import { donneesVides } from './donnees.ts'
import { tableauDeBord } from './tableau-de-bord.ts'

const JOUR = '2026-12-31'
const demo = {
  ...donneesDemo(JOUR, new Date('2026-12-31T10:00:00Z')),
  aujourdhui: JOUR,
  demo: true,
}

describe('tableau de bord', () => {
  const t = tableauDeBord(demo)

  it('compte les notes par statut', () => {
    expect(t.statuts).toEqual({ afaire: 11, encours: 6, fait: 3, faitsCeMois: 3 })
  })

  it('range les retards du plus ancien au plus récent', () => {
    expect(t.retards.map((n) => n.id)).toEqual(['electricite', 'devis'])
  })

  it('garde les 7 prochains jours, aujourd’hui compris', () => {
    expect(t.semaine.map((n) => n.id)).toEqual(['facture', 'garage', 'cv', 'anniversaire'])
  })

  it('compare le mois au budget et trouve le groupe qui dépasse le plus', () => {
    expect(t.prevu).toBe(190_000)
    expect(t.depense).toBeGreaterThan(0)
    expect(t.pire?.nom).toBe('Famille & entraide')
  })

  it('sait si l’année a un budget', () => {
    expect(t.aBudget).toBe(true)
    expect(tableauDeBord({ ...demo, aujourdhui: '2027-01-01' })).toMatchObject({
      aBudget: false,
      prevu: 0,
      depense: 0,
    })
  })

  it('ne calcule pas de rythme le dernier jour du mois', () => {
    expect(t.rythme).toBeNull()
    const milieu = tableauDeBord({ ...demo, aujourdhui: '2026-12-15' })
    expect(milieu.rythme).toBe(Math.round((milieu.depense / 15) * 31))
  })

  it('repère les paris perdus et les notes en cours oubliées', () => {
    expect(t.paris.mises).toBeGreaterThan(t.paris.gains)
    expect(t.endormies.map((e) => e.note.id)).toEqual(['espagnol'])
    expect(t.endormies[0].jours).toBeGreaterThan(30)
  })

  it('montre les 6 derniers mois, le mois en cours en dernier', () => {
    expect(t.sixMois.map((s) => s.mois)).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ])
    expect(t.sixMois.at(-1)?.courant).toBe(true)
  })

  it('reste juste sans aucune donnée', () => {
    const vide = tableauDeBord({ ...donneesVides(), aujourdhui: JOUR, demo: false })
    expect(vide).toMatchObject({ depense: 0, prevu: 0, rythme: null, retards: [], pire: null })
    expect(vide.sixMois.every((s) => s.depense === 0)).toBe(true)
  })
})
