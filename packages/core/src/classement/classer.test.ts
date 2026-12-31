import { describe, expect, it } from 'vitest'
import {
  type Dictionnaire,
  apprendre,
  classer,
  construireDictionnaire,
  estClassementValide,
} from './classer.ts'
import { cleDeLibelle, normaliser } from './cle.ts'
import { correspond } from './mots-cles.ts'

describe('clés', () => {
  it('rapproche les libellés écrits différemment', () => {
    expect(cleDeLibelle('Resto & Pause (midi)')).toBe('restopause')
    expect(cleDeLibelle('resto&pause')).toBe('restopause')
    expect(cleDeLibelle('Épargne')).toBe('epargne')
    expect(normaliser('Été À Noël')).toBe('ete a noel')
  })

  it('lit les trois façons d’écrire un mot clé', () => {
    expect(correspond('pel', ['=pel'])).toBe(true)
    expect(correspond('pelote', ['=pel'])).toBe(false)
    expect(correspond('cotbaf', ['^cot'])).toBe(true)
    expect(correspond('escot', ['^cot'])).toBe(false)
    expect(correspond('loyerjanvier', ['loyer'])).toBe(true)
  })
})

describe('classer avec les mots clés', () => {
  it('range les dépenses dans leurs 5 groupes', () => {
    expect(classer('Loyer')).toEqual({ genre: 'depense', groupe: 0 })
    expect(classer('Courses')).toEqual({ genre: 'depense', groupe: 1 })
    expect(classer('Resto')).toEqual({ genre: 'depense', groupe: 2 })
    expect(classer('Papa')).toEqual({ genre: 'depense', groupe: 3 })
    expect(classer('Permis')).toEqual({ genre: 'depense', groupe: 4 })
  })

  it('reconnaît l’épargne et les entrées sans rubrique', () => {
    expect(classer('Livret A')).toEqual({ genre: 'epargne', groupe: 0 })
    expect(classer('Salaire')).toEqual({ genre: 'entree', groupe: 0 })
    expect(classer('Fiverr')).toEqual({ genre: 'entree', groupe: 1 })
  })

  it('préfère la dépense quand rien ne dit que c’est une entrée', () => {
    expect(classer('Paris')).toEqual({ genre: 'depense', groupe: 2 })
    expect(classer('Paris', { rubrique: 'entree' })).toEqual({ genre: 'entree', groupe: 4 })
  })

  it('distingue l’argent repris sur l’épargne dans les entrées', () => {
    expect(classer('Épargne', { rubrique: 'entree' })).toEqual({ genre: 'mouvement', groupe: 0 })
    expect(classer('Economie', { rubrique: 'entree' })).toEqual({ genre: 'mouvement', groupe: 0 })
    expect(classer('Épargne')).toEqual({ genre: 'epargne', groupe: 0 })
    expect(classer('Cotisation', { rubrique: 'entree' })).toEqual({ genre: 'entree', groupe: 3 })
    expect(classer('Cotisation', { rubrique: 'depense' })).toEqual({ genre: 'epargne', groupe: 0 })
  })

  it('suit le bouton ou le bloc choisi', () => {
    expect(classer('Loyer', { rubrique: 'epargne' })).toEqual({ genre: 'epargne', groupe: 0 })
    expect(classer('Salaire', { rubrique: 'depense' })).toEqual({ genre: 'depense', groupe: 1 })
  })

  it('suit le groupe du bloc, sauf pour l’épargne', () => {
    const help = { rubrique: 'depense' as const, groupeDuBloc: 3 }
    expect(classer('Courses', help)).toEqual({ genre: 'depense', groupe: 3 })
    expect(classer('PEA', { rubrique: 'depense', groupeDuBloc: 4 })).toEqual({
      genre: 'epargne',
      groupe: 0,
    })
    // le groupe du bloc ne compte que pour les dépenses
    expect(classer('Machin', { rubrique: 'entree', groupeDuBloc: 3 })).toEqual({
      genre: 'entree',
      groupe: 1,
    })
  })

  it('a un classement par défaut pour chaque rubrique', () => {
    expect(classer('Truc')).toEqual({ genre: 'depense', groupe: 1 })
    expect(classer('Truc', { rubrique: 'depense' })).toEqual({ genre: 'depense', groupe: 1 })
    expect(classer('Truc', { rubrique: 'entree' })).toEqual({ genre: 'entree', groupe: 1 })
  })
})

describe('dictionnaire', () => {
  const dico: Dictionnaire = {
    depense: { boulangerie: { genre: 'depense', groupe: 2 } },
    entree: { paris: { genre: 'entree', groupe: 4 }, appart: { genre: 'mouvement', groupe: 0 } },
  }

  it('passe avant les mots clés et avant le bloc', () => {
    expect(classer('Boulangerie', { dictionnaire: dico })).toEqual({ genre: 'depense', groupe: 2 })
    expect(
      classer('Boulangerie', { dictionnaire: dico, rubrique: 'depense', groupeDuBloc: 0 }),
    ).toEqual({ genre: 'depense', groupe: 2 })
  })

  it('cherche dans la bonne rubrique', () => {
    expect(classer('Paris', { dictionnaire: dico, rubrique: 'entree' })).toEqual({
      genre: 'entree',
      groupe: 4,
    })
    expect(classer('Paris', { dictionnaire: dico, rubrique: 'depense' })).toEqual({
      genre: 'depense',
      groupe: 2,
    })
    // sans rubrique : dépenses, puis entrées
    expect(classer('Appart', { dictionnaire: dico })).toEqual({ genre: 'mouvement', groupe: 0 })
  })

  it('apprend une correction sans toucher l’original', () => {
    const appris = apprendre(dico, 'Boulangerie', { genre: 'depense', groupe: 1 }, 'depense')
    expect(classer('boulangerie', { dictionnaire: appris })).toEqual({
      genre: 'depense',
      groupe: 1,
    })
    expect(dico.depense?.boulangerie.groupe).toBe(2)
  })

  it('range une correction dans la rubrique de son genre si on ne la donne pas', () => {
    const d = apprendre({}, 'Prime', { genre: 'entree', groupe: 0 })
    expect(d.entree?.prime).toEqual({ genre: 'entree', groupe: 0 })
    expect(apprendre({}, 'PEL', { genre: 'epargne', groupe: 0 }).epargne?.pel).toBeDefined()
    expect(apprendre({}, 'Aide', { genre: 'mouvement', groupe: 0 }).entree?.aide).toBeDefined()
    expect(apprendre({}, 'Gaz', { genre: 'depense', groupe: 0 }).depense?.gaz).toBeDefined()
  })

  it('refuse un classement inconnu et ignore un libellé vide', () => {
    expect(() => apprendre({}, 'x', { genre: 'depense', groupe: 9 })).toThrow(RangeError)
    expect(apprendre(dico, '()', { genre: 'depense', groupe: 1 })).toBe(dico)
  })

  it('se construit à partir de l’historique : le plus fréquent, puis le plus récent', () => {
    const d = construireDictionnaire([
      { libelle: 'Marché', rubrique: 'depense', classement: { genre: 'depense', groupe: 1 } },
      { libelle: 'marche', rubrique: 'depense', classement: { genre: 'depense', groupe: 3 } },
      { libelle: 'Marché', rubrique: 'depense', classement: { genre: 'depense', groupe: 1 } },
      { libelle: 'Bus', rubrique: null, classement: { genre: 'depense', groupe: 0 } },
      { libelle: 'Bus', rubrique: null, classement: { genre: 'depense', groupe: 4 } },
      { libelle: 'Vélo', rubrique: 'entree', classement: { genre: 'entree', groupe: 4 } },
      { libelle: '', rubrique: 'depense', classement: { genre: 'depense', groupe: 1 } },
      { libelle: 'Faux', rubrique: 'depense', classement: { genre: 'epargne', groupe: 2 } },
    ])
    expect(d.depense?.marche).toEqual({ genre: 'depense', groupe: 1 })
    expect(d.depense?.bus).toEqual({ genre: 'depense', groupe: 4 })
    expect(d.entree?.velo).toEqual({ genre: 'entree', groupe: 4 })
    expect(d.depense?.faux).toBeUndefined()
  })
})

describe('estClassementValide', () => {
  it('connaît les groupes de chaque genre', () => {
    expect(estClassementValide({ genre: 'depense', groupe: 4 })).toBe(true)
    expect(estClassementValide({ genre: 'entree', groupe: 5 })).toBe(false)
    expect(estClassementValide({ genre: 'epargne', groupe: 0 })).toBe(true)
    expect(estClassementValide({ genre: 'mouvement', groupe: 1 })).toBe(false)
    expect(estClassementValide({ genre: 'depense', groupe: 1.5 })).toBe(false)
  })
})
