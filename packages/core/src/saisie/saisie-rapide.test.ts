import { describe, expect, it } from 'vitest'
import { lireSaisieRapide } from './saisie-rapide.ts'

const CATEGORIES = [
  { id: 'notes', nom: 'Notes rapides' },
  { id: 'c-famille', nom: 'Famille' },
  { id: 'c-perso', nom: 'Perso & maison' },
  { id: 'c-pro', nom: 'Projets tech' },
  { id: 'c-projets', nom: 'Projets' },
  { id: 'c-vieille', nom: 'Voyages', supprimeLe: '2027-01-01T00:00:00.000Z' },
]
const AUJ = '2027-03-10'
const lire = (texte: string, auj = AUJ) => lireSaisieRapide(texte, CATEGORIES, auj)

describe('lireSaisieRapide', () => {
  it('garde un texte simple tel quel', () => {
    expect(lire('  Appeler   le garage ')).toEqual({
      titre: 'Appeler le garage',
      categorieId: null,
      echeance: null,
    })
  })

  it('range dans la catégorie dont le nom commence par le mot', () => {
    expect(lire('Anniversaire de maman #fam')).toMatchObject({
      titre: 'Anniversaire de maman',
      categorieId: 'c-famille',
    })
    expect(lire('#perso Changer l’ampoule').categorieId).toBe('c-perso')
  })

  it('préfère le nom exact à un simple début', () => {
    expect(lire('Idée #projets').categorieId).toBe('c-projets')
    expect(lire('Idée #proj').categorieId).toBe('c-pro')
  })

  it('reconnaît l’identifiant d’une catégorie fixe', () => {
    expect(lire('Pain #notes').categorieId).toBe('notes')
  })

  it('laisse un # inconnu dans le texte, et ignore les catégories supprimées', () => {
    expect(lire('Réviser #urgent')).toMatchObject({ titre: 'Réviser #urgent', categorieId: null })
    expect(lire('Billets #voyages').categorieId).toBeNull()
  })

  it('lit une date sans année, l’an prochain si elle est passée', () => {
    expect(lire('Permis @15/04').echeance).toBe('2027-04-15')
    expect(lire('Impôts @10/03').echeance).toBe('2027-03-10')
    expect(lire('Vœux @02/01').echeance).toBe('2028-01-02')
    expect(lire('Dossier @5.6').echeance).toBe('2027-06-05')
  })

  it('lit une date avec l’année sur 2 ou 4 chiffres', () => {
    expect(lire('Visa @01-02-2028').echeance).toBe('2028-02-01')
    expect(lire('Visa @01/02/28 #fam')).toEqual({
      titre: 'Visa',
      categorieId: 'c-famille',
      echeance: '2028-02-01',
    })
  })

  it('cherche le 29 février l’année où il existe', () => {
    expect(lire('Fête @29/02', '2027-03-10').echeance).toBe('2028-02-29')
  })

  it('laisse une date impossible dans le texte', () => {
    expect(lire('RDV @31/04')).toMatchObject({ titre: 'RDV @31/04', echeance: null })
    expect(lire('Prix @12/2025€')).toMatchObject({ echeance: null })
  })

  it('comprend @demain et @aujourdhui', () => {
    expect(lire('Payer le loyer @demain').echeance).toBe('2027-03-11')
    expect(lire('@aujourd’hui Pharmacie')).toMatchObject({ titre: 'Pharmacie', echeance: AUJ })
    expect(lire('Pharmacie @AUJ').echeance).toBe(AUJ)
  })

  it('refuse un « aujourd’hui » invalide', () => {
    expect(() => lire('x @12/05', 'hier')).toThrow(RangeError)
  })
})
