import { describe, expect, it } from 'vitest'
import {
  CategorieRefusee,
  categoriesFixes,
  creerCategorie,
  estCategorieFixe,
  renommerCategorie,
  supprimerCategorie,
} from './categories.ts'
import { creerNote } from './notes.ts'
import type { Moment } from './dates.ts'

const quand: Moment = { instant: '2027-01-04T09:00:00.000Z', jour: '2027-01-04' }
const apres: Moment = { instant: '2027-01-05T09:00:00.000Z', jour: '2027-01-05' }

describe('catégories', () => {
  it('crée une catégorie avec un nom propre', () => {
    const c = creerCategorie({ nom: '  Projets   tech ', couleur: '#2E8A8A', ordre: 3 }, quand)
    expect(c).toMatchObject({ nom: 'Projets tech', vue: 'liste', ordre: 3, supprimeLe: null })
    expect(() => creerCategorie({ nom: '  ', couleur: '#000', ordre: 0 }, quand)).toThrow(
      CategorieRefusee,
    )
  })

  it('fournit les trois catégories fixes', () => {
    const fixes = categoriesFixes(quand)
    expect(fixes.map((c) => c.id)).toEqual(['notes', 'argent', 'archives'])
    expect(fixes.find((c) => c.id === 'argent')?.vue).toBe('argent')
    expect(estCategorieFixe('archives')).toBe(true)
    expect(estCategorieFixe('famille')).toBe(false)
  })

  it('renomme une catégorie', () => {
    const c = creerCategorie({ id: 'f', nom: 'Famille', couleur: '#B0567A', ordre: 1 }, quand)
    expect(renommerCategorie(c, 'Famille & proches', apres)).toMatchObject({
      nom: 'Famille & proches',
      modifieLe: apres.instant,
    })
  })

  it('supprime une catégorie et range ses notes dans Notes rapides', () => {
    const c = creerCategorie({ id: 'idees', nom: 'Idées', couleur: '#8667B5', ordre: 2 }, quand)
    const notes = [
      creerNote({ id: 'a', categorieId: 'idees' }, quand),
      creerNote({ id: 'b', categorieId: 'famille' }, quand),
    ]
    const { categorie, notesDeplacees } = supprimerCategorie(c, notes, apres)
    expect(categorie.supprimeLe).toBe(apres.instant)
    expect(notesDeplacees).toHaveLength(1)
    expect(notesDeplacees[0]).toMatchObject({
      id: 'a',
      categorieId: 'notes',
      modifieLe: apres.instant,
    })
  })

  it('refuse de supprimer une catégorie fixe', () => {
    const [notesRapides] = categoriesFixes(quand)
    expect(() => supprimerCategorie(notesRapides, [], apres)).toThrow(/catégories fixes/)
  })
})
