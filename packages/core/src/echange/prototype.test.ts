import { describe, expect, it } from 'vitest'
import { categoriesFixes, creerCategorie } from '../domaine/categories.ts'
import { creerBudget } from '../domaine/budget.ts'
import { creerLigne } from '../domaine/lignes.ts'
import type { Moment } from '../domaine/dates.ts'
import { plusRecents } from '../synchro/fusion.ts'
import { ExportIllisible, lireExportPrototype, type Existantes } from './prototype.ts'
import { creerSauvegarde, nombreDElements, nomDeSauvegarde } from './sauvegarde.ts'

// Une sauvegarde du prototype, inventée : mêmes champs que « Copier une sauvegarde ».
const quand: Moment = { instant: '2027-01-02T10:00:00.000Z', jour: '2027-01-02' }
const vide: Existantes = { categories: categoriesFixes(), budgets: [], lignes: [] }

const exportPrototype = {
  version: 1,
  exporte: '2027-01-01T18:30:00.000Z',
  cats: [
    { id: 'notes', nom: 'Notes rapides', c: '#8A857C', vue: 'liste' },
    { id: 'jardin', nom: 'Jardin', c: '#5E8C61', vue: 'tableau' },
    { id: 'argent', nom: 'Argent', c: '#6F7F2A', vue: 'argent' },
  ],
  notes: [
    {
      id: 'tondeuse',
      type: 'note',
      cat: 'jardin',
      titre: 'Réparer la tondeuse',
      texte: 'Lame à changer',
      liste: [
        { t: 'Acheter la lame', ok: true },
        { t: '  ', ok: false },
      ],
      echeance: '2027-03-31',
      statut: 'encours',
      objectif: true,
      sources: ['Trello', 3],
      cree: '2026-11-02',
      maj: '2026-12-20',
      majT: Date.parse('2026-12-20T09:15:00.000Z'),
    },
    {
      id: 'livre',
      type: 'note',
      cat: 'lectures',
      titre: '',
      texte: '\nLire « Le Petit Prince »\nà la plage',
      liste: [],
      echeance: '2027-02-30',
      statut: 'fait',
      faitLe: '2026-12-01',
      objectif: false,
      sources: [],
      cree: 'hier',
      maj: '2026-12-01',
    },
    {
      id: 'ancienne',
      type: 'note',
      cat: 'archives',
      titre: 'Dépenses 2020 (note d’origine)',
      texte: 'Courses:12',
      liste: [],
      echeance: null,
      statut: 'fait',
      objectif: false,
      archive: true,
      sources: ['Notes iPhone'],
      cree: '2026-12-31',
      maj: '2026-12-31',
    },
    { id: 'vide', type: 'note', cat: 'notes', titre: '  ', texte: '', liste: [] },
    { id: 'mystere', type: 'tableau', titre: 'Inconnu' },
    {
      id: 'budget-2027',
      type: 'budget',
      cat: 'argent',
      titre: 'Budget 2027',
      annee: 2027,
      cibles: [700, 250.5, 180, 500, 150],
      epargne: 800,
      maj: '2026-12-31',
    },
    { id: 'budget-faux', type: 'budget', annee: 'deux mille' },
    'pas une note',
  ],
  mois: {
    '2026-12': [
      { id: 'l1', l: 'Salaire', v: '1800€', e: 1800, k: 'r', g: 0 },
      { id: 'l2', l: ' Courses  du   soir ', v: '45', e: 45, k: 'd', g: 1 },
      { id: 'l3', l: 'Taxi', v: '25k', e: 38.11, k: 'd', g: 2 },
      { id: 'l4', l: 'Livret', v: '200€', e: 200, k: 's', g: 3 },
      { id: 'l5', l: 'Repris', v: '100€', e: 100, k: 'm', g: 0 },
      { id: 'l6', l: 'Sans genre', v: '10', e: 10, k: 'x', g: 0 },
      { id: 'l7', l: 'Groupe faux', v: '10', e: 10, k: 'd', g: 9 },
      { id: 'l8', l: '', v: '10', e: 10, k: 'd', g: 1 },
      { l: 'Sans id ni euros', v: '12,50', k: 'd', g: 1 },
      { id: 'l9', l: 'Sans montant', v: 'beaucoup', k: 'd', g: 1 },
    ],
    '2026-13': [{ id: 'z', l: 'Mois faux', v: '1', e: 1, k: 'd', g: 1 }],
    '2027-01': 'pas une liste',
  },
}

describe('lire une sauvegarde du prototype', () => {
  const { listes, resume } = lireExportPrototype(exportPrototype, vide, quand)

  it('traduit les notes, avec leurs cases, leur statut et leurs dates', () => {
    const tondeuse = listes.notes.find((n) => n.id === 'tondeuse')
    expect(tondeuse).toEqual({
      id: 'tondeuse',
      categorieId: 'jardin',
      titre: 'Réparer la tondeuse',
      texte: 'Lame à changer',
      cases: [{ texte: 'Acheter la lame', faite: true }],
      echeance: '2027-03-31',
      statut: 'encours',
      faitLe: null,
      objectif: true,
      archive: false,
      sources: ['Trello'],
      creeLe: '2026-11-02T12:00:00.000Z',
      modifieLe: '2026-12-20T09:15:00.000Z',
      supprimeLe: null,
    })
  })

  it('tire le titre du texte, refuse les dates impossibles et range ce qui n’a pas de catégorie', () => {
    const livre = listes.notes.find((n) => n.id === 'livre')
    expect(livre).toMatchObject({
      titre: 'Lire « Le Petit Prince »',
      echeance: null,
      statut: 'fait',
      faitLe: '2026-12-01',
      categorieId: 'lectures',
      modifieLe: '2026-12-01T12:00:00.000Z',
      creeLe: '2026-12-01T12:00:00.000Z',
    })
    // « lectures » n'est ni décrite ni connue : une catégorie à son nom est créée.
    expect(listes.categories.find((c) => c.id === 'lectures')).toMatchObject({
      nom: 'lectures',
      couleur: '#8A857C',
      vue: 'liste',
    })
  })

  it('met les notes d’origine dans Archives, en lecture seule', () => {
    expect(listes.notes.find((n) => n.id === 'ancienne')).toMatchObject({
      categorieId: 'archives',
      archive: true,
    })
    expect(resume).toMatchObject({ notes: 2, archives: 1 })
  })

  it('crée les catégories du prototype à la suite, sans toucher aux catégories fixes', () => {
    expect(listes.categories.map((c) => [c.id, c.nom, c.vue, c.ordre])).toEqual([
      ['jardin', 'Jardin', 'tableau', 0],
      ['lectures', 'lectures', 'liste', 1],
    ])
    expect(listes.categories.every((c) => c.modifieLe === exportPrototype.exporte)).toBe(true)
    expect(resume.categories).toBe(2)
  })

  it('traduit le budget en centimes, avec l’identifiant de son année', () => {
    expect(listes.budgets).toEqual([
      {
        id: 'budget-2027',
        annee: 2027,
        titre: 'Budget 2027',
        cibles: [70000, 25050, 18000, 50000, 15000],
        epargne: 80000,
        archive: false,
        modifieLe: '2026-12-31T12:00:00.000Z',
        supprimeLe: null,
      },
    ])
  })

  it('traduit les lignes des mois dans l’ordre, en gardant la valeur tapée', () => {
    expect(
      listes.lignes.map((l) => [l.libelle, l.valeur, l.centimes, l.fcfa, l.genre, l.groupe]),
    ).toEqual([
      ['Salaire', '1800€', 180000, 0, 'entree', 0],
      ['Courses du soir', '45', 4500, 0, 'depense', 1],
      ['Taxi', '25k', 3811, 25000, 'depense', 2],
      ['Livret', '200€', 20000, 0, 'epargne', 0],
      ['Repris', '100€', 10000, 0, 'mouvement', 0],
      ['Sans id ni euros', '12,50', 1250, 0, 'depense', 1],
    ])
    expect(listes.lignes.map((l) => l.id)).toEqual([
      '2026-12-l1',
      '2026-12-l2',
      '2026-12-l3',
      '2026-12-l4',
      '2026-12-l5',
      '2026-12-8',
    ])
    expect(listes.lignes.map((l) => l.ordre)).toEqual([0, 1, 2, 3, 4, 8])
    expect(listes.lignes.every((l) => l.modifieLe === exportPrototype.exporte)).toBe(true)
  })

  it('résume ce qui arrive et compte ce qui est laissé de côté', () => {
    expect(resume).toMatchObject({
      budgets: 1,
      mois: 1,
      lignes: 6,
      premierMois: '2026-12',
      dernierMois: '2026-12',
      moisDejaRemplis: [],
      // note vide, type inconnu, budget sans année, « pas une note », 4 lignes illisibles
      ignores: 8,
    })
  })

  it('lit aussi le texte collé, et refuse ce qui n’est pas une sauvegarde', () => {
    const collee = lireExportPrototype(JSON.stringify(exportPrototype), vide, quand)
    expect(collee.listes).toEqual(listes)
    expect(() => lireExportPrototype('{"notes": ', vide, quand)).toThrow(/pas du JSON/)
    expect(() => lireExportPrototype({ cats: [] }, vide, quand)).toThrow(ExportIllisible)
    expect(() => lireExportPrototype(null, vide, quand)).toThrow(ExportIllisible)
  })
})

describe('rattacher l’import à ce que MemoMe a déjà', () => {
  it('range les notes dans une catégorie du même nom, créée à la main', () => {
    const jardin = creerCategorie({ nom: 'jardin', couleur: '#000000', ordre: 4 }, quand)
    const { listes, resume } = lireExportPrototype(
      exportPrototype,
      { ...vide, categories: [...vide.categories, jardin] },
      quand,
    )
    expect(listes.categories.map((c) => c.id)).toEqual(['lectures'])
    expect(listes.categories[0].ordre).toBe(5)
    expect(listes.notes.find((n) => n.id === 'tondeuse')?.categorieId).toBe(jardin.id)
    expect(resume.categories).toBe(1)
  })

  it('garde la place d’une catégorie déjà importée, et ne la recompte pas', () => {
    const premiere = lireExportPrototype(exportPrototype, vide, quand).listes.categories
    const deplacees = premiere.map((c) => ({ ...c, ordre: c.ordre + 7 }))
    const { listes, resume } = lireExportPrototype(
      exportPrototype,
      { ...vide, categories: [...vide.categories, ...deplacees] },
      quand,
    )
    expect(listes.categories.map((c) => c.ordre)).toEqual([7, 8])
    expect(resume.categories).toBe(0)
  })

  it('reprend le budget de la même année, et signale les mois déjà tapés à la main', () => {
    const budget = { ...creerBudget({ annee: 2027 }, quand), id: 'un-vieux-budget' }
    const tapee = creerLigne(
      {
        mois: '2026-12',
        libelle: 'Pain',
        valeur: '2',
        classement: { genre: 'depense', groupe: 1 },
      },
      quand,
    )
    const { listes, resume } = lireExportPrototype(
      exportPrototype,
      { ...vide, budgets: [budget], lignes: [tapee] },
      quand,
    )
    expect(listes.budgets[0].id).toBe('un-vieux-budget')
    expect(resume.moisDejaRemplis).toEqual(['2026-12'])
  })

  it('rejouer le même import n’apporte rien de neuf', () => {
    const premiere = lireExportPrototype(exportPrototype, vide, quand).listes
    const deuxieme = lireExportPrototype(exportPrototype, vide, quand).listes
    expect(plusRecents(premiere.notes, deuxieme.notes)).toEqual([])
    expect(plusRecents(premiere.lignes, deuxieme.lignes)).toEqual([])
    // Une note changée depuis dans MemoMe n'est pas écrasée par l'ancienne version.
    const changee = { ...premiere.notes[0], titre: 'Tondeuse réparée', modifieLe: quand.instant }
    expect(plusRecents([changee], deuxieme.notes).map((n) => n.id)).not.toContain(changee.id)
  })
})

describe('dates et identifiants sans repère', () => {
  it('date les lignes de la note la plus récente quand la sauvegarde n’a pas de date', () => {
    const sansDate = {
      notes: [
        { id: 'a', titre: 'A', maj: '2026-10-01' },
        { id: 'b', titre: 'B', majT: Date.parse('2026-11-05T08:00:00.000Z') },
      ],
      mois: { '2026-10': [{ id: 1, l: 'Pain', v: '2', e: 2, k: 'd', g: 1 }] },
    }
    const { listes } = lireExportPrototype(sansDate, vide, quand)
    expect(listes.lignes[0]).toMatchObject({
      id: '2026-10-1',
      modifieLe: '2026-11-05T08:00:00.000Z',
    })
    expect(listes.notes.map((n) => n.categorieId)).toEqual(['notes', 'notes'])
  })

  it('prend le moment présent quand rien n’est daté', () => {
    const { listes } = lireExportPrototype({ notes: [{ id: 7, titre: 'Sans date' }] }, vide, quand)
    expect(listes.notes[0]).toMatchObject({ id: '7', modifieLe: quand.instant })
  })

  it('raccourcit un identifiant trop long en une empreinte stable', () => {
    const long = 'x'.repeat(80)
    const lire = () =>
      lireExportPrototype({ notes: [{ id: long, titre: 'Long' }] }, vide, quand).listes.notes[0]
    expect(lire().id).toMatch(/^p-[0-9a-f]{8}-80$/)
    expect(lire().id).toBe(lire().id)
  })
})

describe('la sauvegarde de MemoMe', () => {
  it('rassemble les cinq listes, avec son format et sa date', () => {
    const listes = {
      categories: categoriesFixes(),
      notes: [],
      budgets: [creerBudget({ annee: 2027 }, quand)],
      lignes: [],
      dictionnaire: [],
    }
    expect(creerSauvegarde(listes, quand)).toEqual({
      format: 'memome',
      version: 1,
      exporteLe: quand.instant,
      ...listes,
    })
    expect(nombreDElements(listes)).toBe(4)
    expect(nombreDElements({ notes: [] })).toBe(0)
    expect(nomDeSauvegarde('2027-01-02')).toBe('memome-2027-01-02.json')
  })
})
