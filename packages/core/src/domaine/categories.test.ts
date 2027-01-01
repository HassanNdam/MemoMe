import { describe, expect, it } from 'vitest'
import {
  CategorieRefusee,
  categoriesFixes,
  creerCategorie,
  dansLOrdre,
  estCategorieFixe,
  modifierCategorie,
  nomDejaPris,
  placerCategorie,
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
    const fixes = categoriesFixes()
    expect(fixes.map((c) => c.id)).toEqual(['notes', 'argent', 'archives'])
    // Les mêmes partout, datées d'avant tout : un appareil neuf n'écrase rien à la synchro.
    expect(categoriesFixes()).toEqual(fixes)
    expect(fixes.every((c) => c.modifieLe === '2000-01-01T00:00:00.000Z')).toBe(true)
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
    const [notesRapides] = categoriesFixes()
    expect(() => supprimerCategorie(notesRapides, [], apres)).toThrow(/catégories fixes/)
  })

  it('modifie le nom, la couleur et l’affichage ; Argent reste en argent', () => {
    const c = creerCategorie({ id: 'f', nom: 'Famille', couleur: '#B0567A', ordre: 1 }, quand)
    expect(modifierCategorie(c, { couleur: '#3F72AF', vue: 'tableau' }, apres)).toMatchObject({
      nom: 'Famille',
      couleur: '#3F72AF',
      vue: 'tableau',
      modifieLe: apres.instant,
    })
    expect(() => modifierCategorie(c, { nom: ' ' }, apres)).toThrow(CategorieRefusee)
    expect(() => modifierCategorie(c, { vue: 'argent' }, apres)).toThrow(/réservé/)
    const argent = categoriesFixes()[1]
    expect(modifierCategorie(argent, { nom: 'Budget', vue: 'liste' }, apres)).toMatchObject({
      nom: 'Budget',
      vue: 'argent',
    })
  })

  it('repère un nom déjà pris, aux accents près, sauf la catégorie elle-même', () => {
    const cats = [
      creerCategorie({ id: 'sante', nom: 'Santé', couleur: '#000', ordre: 0 }, quand),
      {
        ...creerCategorie({ id: 'x', nom: 'Voyages', couleur: '#000', ordre: 1 }, quand),
        supprimeLe: apres.instant,
      },
    ]
    expect(nomDejaPris('sante', cats)).toBe(true)
    expect(nomDejaPris(' SANTÉ ', cats, 'sante')).toBe(false)
    expect(nomDejaPris('Voyages', cats)).toBe(false)
  })

  it('place une catégorie dans le menu et ne renvoie que celles qui bougent', () => {
    const cats = ['a', 'b', 'c', 'd'].map((id, ordre) =>
      creerCategorie({ id, nom: id, couleur: '#000', ordre }, quand),
    )
    const bougees = placerCategorie(cats, 'd', 1, apres)
    expect(bougees.map((c) => [c.id, c.ordre])).toEqual([
      ['d', 1],
      ['b', 2],
      ['c', 3],
    ])
    expect(bougees.every((c) => c.modifieLe === apres.instant)).toBe(true)
    const apresDeplacement = cats.map((c) => bougees.find((b) => b.id === c.id) ?? c)
    expect(dansLOrdre(apresDeplacement).map((c) => c.id)).toEqual(['a', 'd', 'b', 'c'])
    expect(placerCategorie(cats, 'a', 99, apres).map((c) => c.id)).toEqual(['b', 'c', 'd', 'a'])
    expect(placerCategorie(cats, 'b', 1, apres)).toEqual([])
    expect(() => placerCategorie(cats, 'z', 0, apres)).toThrow(CategorieRefusee)
  })
})
