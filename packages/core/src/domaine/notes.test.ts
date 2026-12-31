import { describe, expect, it } from 'vitest'
import {
  NoteEnLectureSeule,
  ajouterCase,
  basculerCase,
  changerStatut,
  creerNote,
  estVide,
  modifierNote,
  progression,
} from './notes.ts'
import type { Moment } from './dates.ts'

const lundi: Moment = { instant: '2027-01-04T09:00:00.000Z', jour: '2027-01-04' }
const mardi: Moment = { instant: '2027-01-05T18:00:00.000Z', jour: '2027-01-05' }

describe('creerNote', () => {
  it('crée une note « À faire » dans Notes rapides par défaut', () => {
    const n = creerNote({ titre: 'Appeler le garage' }, lundi)
    expect(n).toMatchObject({
      categorieId: 'notes',
      titre: 'Appeler le garage',
      statut: 'afaire',
      faitLe: null,
      archive: false,
      creeLe: lundi.instant,
      modifieLe: lundi.instant,
      supprimeLe: null,
    })
    expect(n.id).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('garde l’identifiant et les champs donnés', () => {
    const n = creerNote(
      {
        id: 'a1',
        categorieId: 'famille',
        texte: 'x',
        cases: [{ texte: 'un', faite: true }],
        echeance: '2027-02-01',
        objectif: true,
        sources: ['Trello'],
      },
      lundi,
    )
    expect(n).toMatchObject({
      id: 'a1',
      categorieId: 'famille',
      objectif: true,
      echeance: '2027-02-01',
    })
  })
})

describe('modifier une note', () => {
  const note = creerNote({ id: 'n1', titre: 'Permis' }, lundi)

  it('change les champs et la date de modification', () => {
    const m = modifierNote(note, { titre: 'Permis B', echeance: '2027-03-01' }, mardi)
    expect(m).toMatchObject({ titre: 'Permis B', echeance: '2027-03-01', modifieLe: mardi.instant })
    expect(note.titre).toBe('Permis') // l'original n'est pas touché
  })

  it('note le jour du passage à « Fait » et l’efface si on revient en arrière', () => {
    const faite = changerStatut(note, 'fait', mardi)
    expect(faite).toMatchObject({ statut: 'fait', faitLe: '2027-01-05', modifieLe: mardi.instant })
    expect(changerStatut(faite, 'fait', lundi)).toBe(faite)
    expect(changerStatut(faite, 'encours', mardi)).toMatchObject({
      statut: 'encours',
      faitLe: null,
    })
  })

  it('ajoute et coche des cases, et donne l’avancement', () => {
    expect(progression(note)).toBeNull()
    let n = ajouterCase(note, 'Code', lundi)
    n = ajouterCase(n, 'Conduite', lundi)
    n = basculerCase(n, 0, mardi)
    expect(progression(n)).toEqual({ faites: 1, total: 2 })
    expect(basculerCase(n, 0, mardi).cases[0].faite).toBe(false)
    expect(() => basculerCase(n, 5, mardi)).toThrow(RangeError)
  })

  it('refuse toute modification d’une note archivée', () => {
    const archivee = { ...note, archive: true }
    expect(() => modifierNote(archivee, { titre: 'x' }, mardi)).toThrow(NoteEnLectureSeule)
    expect(() => changerStatut(archivee, 'fait', mardi)).toThrow(/lecture seule/)
    expect(() => ajouterCase(archivee, 'x', mardi)).toThrow(NoteEnLectureSeule)
  })
})

describe('estVide', () => {
  it('reconnaît une note sans contenu', () => {
    expect(estVide(creerNote({ titre: '   ' }, lundi))).toBe(true)
    expect(estVide(creerNote({ texte: 'x' }, lundi))).toBe(false)
    expect(estVide(creerNote({ cases: [{ texte: '', faite: false }] }, lundi))).toBe(false)
  })
})
