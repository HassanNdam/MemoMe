import { describe, expect, it } from 'vitest'
import { creerNote } from '../domaine/notes.ts'
import type { Jour, Note } from '../domaine/types.ts'
import {
  PERIODES,
  aSuivre,
  bientot,
  estEnRetard,
  formaterJour,
  libelleEcheance,
  periodeEcheance,
  regrouperParEcheance,
} from './echeances.ts'

const AUJ = '2027-03-10'
const quand = { instant: '2027-03-01T08:00:00.000Z', jour: '2027-03-01' }
const note = (id: string, echeance: Jour | null, autre: Partial<Note> = {}): Note => ({
  ...creerNote({ id, titre: id, echeance }, quand),
  ...autre,
})

describe('periodeEcheance', () => {
  it.each([
    ['2027-03-09', 'en-retard'],
    ['2027-03-10', 'cette-semaine'],
    ['2027-03-17', 'cette-semaine'],
    ['2027-03-18', 'ce-mois-ci'],
    ['2027-04-10', 'ce-mois-ci'],
    ['2027-04-11', 'plus-tard'],
  ])('%s est rangé dans « %s »', (echeance, periode) => {
    expect(periodeEcheance(echeance, AUJ)).toBe(periode)
  })

  it('a quatre périodes nommées', () => {
    expect(PERIODES.map((p) => p.nom)).toEqual([
      'En retard',
      'Cette semaine',
      'Ce mois-ci',
      'Plus tard',
    ])
  })
})

describe('notes à suivre', () => {
  const notes = [
    note('plus-tard', '2027-06-01'),
    note('retard', '2027-03-01'),
    note('semaine-2', '2027-03-15'),
    note('semaine-1', '2027-03-10'),
    note('mois', '2027-03-30'),
    note('sans-date', null),
    note('faite', '2027-03-02', { statut: 'fait' }),
    note('archivee', '2027-03-02', { archive: true }),
    note('jetee', '2027-03-02', { supprimeLe: '2027-03-05T00:00:00.000Z' }),
  ]

  it('écarte les notes sans date, faites, archivées ou à la corbeille', () => {
    expect(notes.filter(aSuivre).map((n) => n.id)).toEqual([
      'plus-tard',
      'retard',
      'semaine-2',
      'semaine-1',
      'mois',
    ])
  })

  it('range et trie par date', () => {
    const g = regrouperParEcheance(notes, AUJ)
    expect(g['en-retard'].map((n) => n.id)).toEqual(['retard'])
    expect(g['cette-semaine'].map((n) => n.id)).toEqual(['semaine-1', 'semaine-2'])
    expect(g['ce-mois-ci'].map((n) => n.id)).toEqual(['mois'])
    expect(g['plus-tard'].map((n) => n.id)).toEqual(['plus-tard'])
  })

  it('dit si une note est en retard', () => {
    expect(estEnRetard(notes[1], AUJ)).toBe(true)
    expect(estEnRetard(notes[6], AUJ)).toBe(false)
    expect(estEnRetard(notes[3], AUJ)).toBe(false)
  })

  it('donne « Bientôt » : les retards et les 7 prochains jours', () => {
    expect(bientot(notes, AUJ).map((n) => n.id)).toEqual(['retard', 'semaine-1', 'semaine-2'])
    expect(bientot(notes, AUJ, 30).map((n) => n.id)).toContain('mois')
  })
})

describe('libellés', () => {
  it('formate le jour, avec l’année si elle change', () => {
    expect(formaterJour('2027-01-15', AUJ)).toBe('15 janv.')
    expect(formaterJour('2028-01-15', AUJ)).toBe('15 janv. 2028')
    expect(() => formaterJour('2027-02-30', AUJ)).toThrow(RangeError)
  })

  it('dit ce que montre la puce d’échéance', () => {
    expect(libelleEcheance('2027-03-03', AUJ)).toBe('En retard · 3 mars')
    expect(libelleEcheance('2027-03-03', AUJ, true)).toBe('3 mars')
    expect(libelleEcheance('2027-03-10', AUJ)).toBe('Aujourd’hui')
    expect(libelleEcheance('2027-03-11', AUJ)).toBe('Demain')
    expect(libelleEcheance('2027-03-14', AUJ)).toBe('Dans 4 jours')
    expect(libelleEcheance('2027-05-01', AUJ)).toBe('1 mai')
  })
})
