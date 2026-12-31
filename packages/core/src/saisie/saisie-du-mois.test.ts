import { describe, expect, it } from 'vitest'
import type { Dictionnaire } from '../classement/classer.ts'
import { lireSaisieDuMois } from './saisie-du-mois.ts'

const mois = '2027-01'

describe('saisie d’un mois', () => {
  it('lit une ligne tapée et la range', () => {
    const s = lireSaisieDuMois('Courses:45', { mois })
    expect(s).toEqual({
      lignes: [
        {
          mois,
          libelle: 'Courses',
          valeur: '45',
          classement: { genre: 'depense', groupe: 1 },
        },
      ],
      nonComprises: [],
      sansMontant: [],
      totauxIgnores: 0,
    })
  })

  it('suit le bouton choisi hors de tout bloc', () => {
    const s = lireSaisieDuMois('Remboursement Paul:50', { mois, rubrique: 'entree' })
    expect(s.lignes[0].classement.genre).toBe('entree')
    const e = lireSaisieDuMois('Pot commun:50', { mois, rubrique: 'epargne' })
    expect(e.lignes[0].classement).toEqual({ genre: 'epargne', groupe: 0 })
  })

  it('range d’abord avec le dictionnaire', () => {
    const dictionnaire: Dictionnaire = { auto: { zizou: { genre: 'depense', groupe: 3 } } }
    const s = lireSaisieDuMois('Zizou:25k', { mois, dictionnaire })
    expect(s.lignes[0].classement).toEqual({ genre: 'depense', groupe: 3 })
  })

  it('lit un mois collé d’un coup, avec ses blocs, ses totaux et ses places vides', () => {
    const texte = [
      'Janvier :',
      '',
      'Entrée :',
      '————',
      'Salaire:1800€',
      'Freelance site:300€',
      'T:2100€',
      '',
      'Dépenses :',
      '---------------',
      'Courses:120€ (max110€)',
      'Taxi:5k',
      'Cursor:',
      'trucs à voir',
      '',
      'Factures :',
      'Box:30€',
      '',
      'Help :',
      'Maman:50k',
      '',
      'Savings :',
      'Livret:300€',
    ].join('\n')
    const s = lireSaisieDuMois(texte, { mois, rubrique: 'depense' })
    expect(s.lignes.map((l) => [l.libelle, l.classement.genre, l.classement.groupe])).toEqual([
      ['Salaire', 'entree', 0],
      ['Freelance site', 'entree', 1],
      ['Courses', 'depense', 1],
      ['Taxi', 'depense', 0],
      ['Box', 'depense', 0],
      ['Maman', 'depense', 3],
      ['Livret', 'epargne', 0],
    ])
    expect(s.lignes.every((l) => l.mois === mois)).toBe(true)
    expect(s.nonComprises).toEqual(['trucs à voir'])
    expect(s.sansMontant).toEqual(['Cursor:'])
    expect(s.totauxIgnores).toBe(1)
  })

  it('suit les titres de mois du texte, dans l’année de l’écran', () => {
    const s = lireSaisieDuMois('Janvier\nCourses:45\nFévrier\nCourses:50', { mois: '2027-03' })
    expect(s.lignes.map((l) => l.mois)).toEqual(['2027-01', '2027-02'])
  })
})
