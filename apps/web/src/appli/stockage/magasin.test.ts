import {
  CategorieRefusee,
  LigneRefusee,
  categoriesFixes,
  creerBudget,
  creerCategorie,
  creerLigne,
  creerNote,
  lireExportPrototype,
  type LigneBudget,
  type Moment,
} from '@memome/core'
import { describe, expect, it } from 'vitest'
import type { Depot, Donnees, Ecriture } from './depot.ts'
import { Magasin } from './magasin.ts'

const QUAND: Moment = { instant: '2027-01-04T09:00:00.000Z', jour: '2027-01-04' }
const horloge = () => QUAND
const unTour = () => new Promise((r) => setTimeout(r, 0))

function donnees(): Donnees {
  const avant: Moment = { instant: '2027-01-01T09:00:00.000Z', jour: '2027-01-01' }
  return {
    categories: [
      creerCategorie({ id: 'famille', nom: 'Famille', couleur: '#B0567A', ordre: 0 }, avant),
      creerCategorie({ id: 'tech', nom: 'Projets tech', couleur: '#2E8A8A', ordre: 1 }, avant),
      ...categoriesFixes(),
    ],
    notes: [
      creerNote({ id: 'garage', categorieId: 'famille', titre: 'Garage' }, avant),
      { ...creerNote({ id: 'vieille', titre: 'Dépenses 2022' }, avant), archive: true },
    ],
    budgets: [],
    lignes: [],
    dictionnaire: [],
  }
}

/** Un dépôt en mémoire qui note ce qu'on lui écrit, et qu'on peut faire échouer. */
function depotTest(initiales = donnees()) {
  const ecritures: Ecriture[] = []
  let rappel: ((d: Donnees) => void) | null = null
  let panne = false
  /** Ralenti : la prochaine écriture attend qu'on appelle finirEcriture(). */
  let ralenti = false
  let liberer = () => {}
  const depot: Depot = {
    immediates: () => initiales,
    surveiller: (r) => {
      rappel = r
      return () => (rappel = null)
    },
    ecrire: async (e) => {
      if (panne) throw new Error('Disque plein')
      if (ralenti) {
        ralenti = false
        await new Promise<void>((r) => (liberer = r))
      }
      ecritures.push(e)
    },
  }
  return {
    depot,
    ecritures,
    emettre: (d: Donnees) => rappel?.(d),
    tomberEnPanne: () => (panne = true),
    ralentir: () => (ralenti = true),
    finirEcriture: () => liberer(),
  }
}

const nouveau = (t = depotTest()) => ({ t, m: new Magasin(t.depot, horloge) })
const note = (m: Magasin, id: string) => m.lire()?.notes.find((n) => n.id === id)

describe('saisie rapide', () => {
  it('range la note par #mot, pose l’échéance et l’enregistre', () => {
    const { t, m } = nouveau()
    const n = m.noter('Appeler le garage #fam @demain')
    expect(n).toMatchObject({ titre: 'Appeler le garage', categorieId: 'famille' })
    expect(n?.echeance).toBe('2027-01-05')
    expect(t.ecritures[0].notes?.[0].id).toBe(n?.id)
    expect(note(m, n!.id)).toBeTruthy()
  })

  it('met dans Notes rapides sans #mot, et ne range jamais dans Archives', () => {
    const { m } = nouveau()
    expect(m.noter('Ranger le grenier #archives')).toMatchObject({
      titre: 'Ranger le grenier #archives',
      categorieId: 'notes',
    })
  })

  it('refuse une saisie sans titre', () => {
    const { t, m } = nouveau()
    expect(m.noter('#famille @demain')).toBeNull()
    expect(t.ecritures).toHaveLength(0)
  })
})

describe('nouvelle note', () => {
  it('reste un brouillon tant qu’elle est vide, puis s’enregistre', () => {
    const { t, m } = nouveau()
    const n = m.nouvelleNote('tech')
    expect(note(m, n.id)?.categorieId).toBe('tech')
    m.enregistrerNote({ ...n, titre: '  ' })
    expect(t.ecritures).toHaveLength(0)
    m.enregistrerNote({ ...n, titre: 'Refaire le site' })
    expect(t.ecritures[0].notes?.[0].titre).toBe('Refaire le site')
  })

  it('ne crée pas de note dans Archives', () => {
    const { m } = nouveau()
    expect(m.nouvelleNote('archives').categorieId).toBe('notes')
  })

  it('oublie un brouillon vide quand plus aucun éditeur ne le montre', async () => {
    const { m } = nouveau()
    const n = m.nouvelleNote()
    // StrictMode : ouvert, fermé, rouvert aussitôt.
    m.ouvrirNote(n.id)
    m.quitterNote(n.id)
    m.ouvrirNote(n.id)
    await unTour()
    expect(note(m, n.id)).toBeTruthy()
    m.quitterNote(n.id)
    await unTour()
    expect(note(m, n.id)).toBeUndefined()
  })

  it('met à la corbeille une note enregistrée qu’on a vidée', async () => {
    const { m } = nouveau()
    m.ouvrirNote('garage')
    m.enregistrerNote({ ...note(m, 'garage')!, titre: '' })
    m.quitterNote('garage')
    await unTour()
    expect(note(m, 'garage')?.supprimeLe).toBe(QUAND.instant)
  })
})

describe('corbeille', () => {
  it('jette, refuse de ressusciter par l’éditeur, puis restaure', () => {
    const { m } = nouveau()
    const avant = note(m, 'garage')!
    expect(m.jeterNote('garage')).toBe(true)
    expect(note(m, 'garage')?.supprimeLe).toBe(QUAND.instant)
    // L'éditeur qui se ferme envoie encore sa dernière version : elle est ignorée.
    m.enregistrerNote({ ...avant, titre: 'Garage, suite' })
    expect(note(m, 'garage')?.supprimeLe).toBe(QUAND.instant)
    m.restaurerNote('garage')
    expect(note(m, 'garage')).toMatchObject({ supprimeLe: null, titre: 'Garage' })
  })

  it('oublie un brouillon au lieu de le jeter', () => {
    const { t, m } = nouveau()
    const n = m.nouvelleNote()
    expect(m.jeterNote(n.id)).toBe(false)
    expect(note(m, n.id)).toBeUndefined()
    expect(t.ecritures).toHaveLength(0)
  })

  it('ne touche pas aux notes archivées', () => {
    const { t, m } = nouveau()
    expect(m.jeterNote('vieille')).toBe(false)
    m.changerStatut('vieille', 'fait')
    m.enregistrerNote({ ...note(m, 'vieille')!, titre: 'Changée' })
    expect(t.ecritures).toHaveLength(0)
  })
})

describe('statut', () => {
  it('passe à Fait avec le jour, pour le tableau de bord', () => {
    const { t, m } = nouveau()
    m.changerStatut('garage', 'fait')
    expect(note(m, 'garage')).toMatchObject({ statut: 'fait', faitLe: '2027-01-04' })
    m.changerStatut('garage', 'fait')
    expect(t.ecritures).toHaveLength(1)
  })
})

describe('catégories', () => {
  const ordre = (m: Magasin) =>
    m
      .lire()!
      .categories.filter((c) => !c.supprimeLe)
      .toSorted((a, b) => a.ordre - b.ordre)
      .map((c) => c.nom)

  it('crée une catégorie à la place choisie', () => {
    const { m } = nouveau()
    const c = m.enregistrerCategorie({
      id: null,
      nom: ' Santé ',
      couleur: '#C77B30',
      vue: 'liste',
      rang: 1,
    })
    expect(c).toMatchObject({ nom: 'Santé', vue: 'liste' })
    expect(ordre(m).slice(0, 3)).toEqual(['Famille', 'Santé', 'Projets tech'])
  })

  it('refuse un nom déjà pris, aux accents près', () => {
    const { m } = nouveau()
    expect(() =>
      m.enregistrerCategorie({ id: null, nom: 'famille', couleur: '#000', vue: 'liste', rang: 0 }),
    ).toThrow(CategorieRefusee)
    // La catégorie elle-même peut garder son nom.
    expect(
      m.enregistrerCategorie({
        id: 'famille',
        nom: 'Famille',
        couleur: '#000',
        vue: 'liste',
        rang: 0,
      }).couleur,
    ).toBe('#000')
  })

  it('renomme et déplace en une fois', () => {
    const { m } = nouveau()
    m.enregistrerCategorie({
      id: 'famille',
      nom: 'Famille & proches',
      couleur: '#B0567A',
      vue: 'tableau',
      rang: 1,
    })
    expect(ordre(m).slice(0, 2)).toEqual(['Projets tech', 'Famille & proches'])
  })

  it('garde l’affichage choisi, sauf pour Argent', () => {
    const { m } = nouveau()
    m.changerVue('tech', 'tableau')
    m.changerVue('argent', 'liste')
    const cats = m.lire()!.categories
    expect(cats.find((c) => c.id === 'tech')?.vue).toBe('tableau')
    expect(cats.find((c) => c.id === 'argent')?.vue).toBe('argent')
  })

  it('supprime une catégorie et range ses notes dans Notes rapides', () => {
    const { m } = nouveau()
    expect(m.supprimerCategorie('famille')).toBe(1)
    expect(note(m, 'garage')?.categorieId).toBe('notes')
    expect(() => m.supprimerCategorie('notes')).toThrow(CategorieRefusee)
  })
})

describe('dépôt', () => {
  it('prévient quand une écriture échoue', async () => {
    const { t, m } = nouveau()
    const erreurs: unknown[] = []
    m.ecouterErreursEcriture((e) => erreurs.push(e))
    t.tomberEnPanne()
    m.noter('Acheter du pain')
    await unTour()
    expect(erreurs).toHaveLength(1)
  })

  it('ignore une relecture arrivée pendant une écriture, puis suit la base', async () => {
    const t = depotTest()
    const { m } = nouveau(t)
    const arreter = m.demarrer()
    t.ralentir()
    const n = m.noter('Acheter du pain')!
    t.emettre(donnees()) // relue avant la fin de l'écriture : sans la note
    expect(note(m, n.id)).toBeTruthy()
    t.finirEcriture()
    await unTour()
    t.emettre({ ...donnees(), notes: [] }) // un autre onglet a tout vidé
    expect(m.lire()?.notes).toHaveLength(0)
    arreter()
  })

  it('attend les données d’IndexedDB avant de les montrer', () => {
    const m = new Magasin({ ...depotTest().depot, immediates: () => null }, horloge)
    expect(m.lire()).toBeNull()
    expect(() => m.noter('Trop tôt')).toThrow(/pas encore lues/)
  })
})

describe('lignes de budget', () => {
  /** Des données avec un budget archivé (2025) et les lignes données. */
  const avecLignes = (lignes: LigneBudget[] = []) => ({
    ...donnees(),
    budgets: [{ ...creerBudget({ annee: 2025 }, QUAND), archive: true }],
    lignes,
  })
  const ligne = (id: string, libelle: string, groupe: number, mois = '2027-01', ordre = 0) =>
    creerLigne(
      { id, mois, libelle, valeur: '10', classement: { genre: 'depense', groupe }, ordre },
      QUAND,
    )
  const lignes = (m: Magasin, mois = '2027-01') =>
    (m.lire()?.lignes ?? []).filter((l) => l.mois === mois && !l.supprimeLe)

  it('ajoute une ligne tapée, rangée et placée à la fin du mois', () => {
    const { t, m } = nouveau(depotTest(avecLignes([ligne('a', 'Loyer', 0, '2027-01', 4)])))
    const r = m.ajouterLignes('Courses:45', '2027-01')
    expect(r.ajoutees).toHaveLength(1)
    expect(r.ajoutees[0]).toMatchObject({
      libelle: 'Courses',
      centimes: 4500,
      genre: 'depense',
      groupe: 1,
      ordre: 5,
    })
    expect(t.ecritures[0].lignes).toEqual(r.ajoutees)
    expect(lignes(m)).toHaveLength(2)
  })

  it('colle un mois entier et rend ce qui n’est pas compris', () => {
    const { m } = nouveau(depotTest(avecLignes()))
    const r = m.ajouterLignes(
      'Entrée :\nSalaire:1800\nT:1800\nDépenses :\nTaxi:5k\nCursor:\nà voir',
      '2027-01',
      'depense',
    )
    expect(r.ajoutees.map((l) => [l.libelle, l.genre, l.ordre])).toEqual([
      ['Salaire', 'entree', 0],
      ['Taxi', 'depense', 1],
    ])
    expect(r).toMatchObject({
      nonComprises: ['à voir'],
      sansMontant: ['Cursor:'],
      totauxIgnores: 1,
    })
  })

  it('n’écrit rien sans ligne lisible, ni dans une année archivée', () => {
    const { t, m } = nouveau(depotTest(avecLignes()))
    expect(m.ajouterLignes('rien à lire', '2027-01').ajoutees).toEqual([])
    expect(m.ajouterLignes('Courses:45', '2025-03').ajoutees).toEqual([])
    expect(t.ecritures).toHaveLength(0)
  })

  it('range avec le dictionnaire appris des lignes déjà notées', () => {
    const anciennes = [ligne('a', 'Zizou', 3, '2026-11'), ligne('b', 'Zizou', 3, '2026-12')]
    const { m } = nouveau(depotTest(avecLignes(anciennes)))
    expect(m.ajouterLignes('Zizou:25k', '2027-01').ajoutees[0].groupe).toBe(3)
  })

  it('corrige une ligne : le dictionnaire retient, les mêmes libellés du mois suivent', () => {
    const avant = [
      ligne('a', 'Zizou', 1),
      ligne('b', 'zizou', 1),
      ligne('c', 'Zizou', 2), // rangée autrement : elle ne bouge pas
      ligne('d', 'Zizou', 1, '2026-12'), // un autre mois : il ne bouge pas
    ]
    const { t, m } = nouveau(depotTest(avecLignes(avant)))
    const r = m.corrigerLigne('a', { classement: { genre: 'depense', groupe: 3 } })
    expect(r).toMatchObject({ reclassee: true, suivantes: 1 })
    expect(t.ecritures[0].lignes?.map((l) => [l.id, l.groupe])).toEqual([
      ['a', 3],
      ['b', 3],
    ])
    expect(t.ecritures[0].dictionnaire?.[0]).toMatchObject({ id: 'depense:zizou', groupe: 3 })
    // La prochaine « Zizou » va dans Famille & entraide
    expect(m.ajouterLignes('Zizou:10', '2027-02').ajoutees[0].groupe).toBe(3)
  })

  it('corrige le montant sans rien apprendre', () => {
    const { t, m } = nouveau(depotTest(avecLignes([ligne('a', 'Courses', 1)])))
    expect(m.corrigerLigne('a', { valeur: '25k' })).toMatchObject({
      reclassee: false,
      ligne: { centimes: 3811, fcfa: 25_000 },
    })
    expect(t.ecritures[0].dictionnaire).toBeUndefined()
    expect(m.corrigerLigne('a', { valeur: '25k' })?.ligne.centimes).toBe(3811)
    expect(t.ecritures).toHaveLength(1)
  })

  it('refuse un montant illisible, et ne touche pas aux archives', () => {
    const archivee = ligne('z', 'Courses', 1, '2025-03')
    const { m } = nouveau(depotTest(avecLignes([ligne('a', 'Courses', 1), archivee])))
    expect(() => m.corrigerLigne('a', { valeur: 'beaucoup' })).toThrow(LigneRefusee)
    expect(m.corrigerLigne('z', { valeur: '20' })).toBeNull()
    expect(m.corrigerLigne('inconnue', { valeur: '20' })).toBeNull()
    expect(m.jeterLignes(['z'])).toEqual([])
  })

  it('jette des lignes, puis les rend avec « Annuler »', () => {
    const { m } = nouveau(depotTest(avecLignes([ligne('a', 'Courses', 1), ligne('b', 'Pain', 1)])))
    expect(m.jeterLignes(['a', 'b', 'inconnue'])).toEqual(['a', 'b'])
    expect(lignes(m)).toHaveLength(0)
    m.restaurerLignes(['a'])
    expect(lignes(m).map((l) => l.id)).toEqual(['a'])
  })
})

describe('budgets', () => {
  it('crée le budget d’une année avec le prévu de l’année d’avant', () => {
    const avant = creerBudget(
      { annee: 2026, cibles: [74_300, 25_000, 18_000, 50_500, 15_000], epargne: 80_000 },
      QUAND,
    )
    const { t, m } = nouveau(depotTest({ ...donnees(), budgets: [avant] }))
    const b = m.creerBudget(2027)
    expect(b).toMatchObject({
      annee: 2027,
      titre: 'Budget 2027',
      cibles: avant.cibles,
      epargne: 80_000,
    })
    expect(t.ecritures[0].budgets).toEqual([b])
    expect(m.creerBudget(2027)).toBe(b)
    expect(t.ecritures).toHaveLength(1)
  })

  it('part de zéro sans budget l’année d’avant', () => {
    const { m } = nouveau()
    expect(m.creerBudget(2027)).toMatchObject({ cibles: [0, 0, 0, 0, 0], epargne: 0 })
  })

  it('change le prévu d’un groupe et de l’épargne, pas celui d’un budget archivé', () => {
    const archive = { ...creerBudget({ annee: 2025 }, QUAND), archive: true }
    const { t, m } = nouveau(depotTest({ ...donnees(), budgets: [archive] }))
    m.creerBudget(2027)
    m.changerPrevu(2027, 0, 74_300)
    m.changerPrevu(2027, 'epargne', 80_000)
    m.changerPrevu(2027, 'epargne', 80_000) // rien ne change : pas d'écriture
    m.changerPrevu(2025, 0, 10_000)
    m.changerPrevu(2030, 0, 10_000)
    expect(t.ecritures).toHaveLength(3)
    const b = m.lire()?.budgets.find((x) => x.annee === 2027)
    expect(b).toMatchObject({ cibles: [74_300, 0, 0, 0, 0], epargne: 80_000 })
  })
})

describe('importer depuis le prototype', () => {
  const exportPrototype = {
    exporte: '2027-01-02T18:00:00.000Z',
    notes: [
      { id: 'garage', titre: 'Garage (version du prototype)', cat: 'famille', maj: '2026-12-31' },
      { id: 'jardin', titre: 'Tailler la haie', cat: 'jardin', maj: '2027-01-02' },
      {
        id: 'budget-2027',
        type: 'budget',
        annee: 2027,
        cibles: [700, 250, 180, 500, 150],
        epargne: 800,
      },
    ],
    mois: { '2027-01': [{ id: 'l1', l: 'Courses', v: '45', e: 45, k: 'd', g: 1 }] },
  }

  it('écrit le neuf et le plus récent, garde ce que MemoMe a de plus récent, et prévient', async () => {
    const { t, m } = nouveau()
    const ecrites: number[] = []
    m.ecouterEcritures(() => ecrites.push(1))
    const lecture = lireExportPrototype(exportPrototype, m.lire()!, QUAND)

    const fait = await m.importer(lecture)

    // « garage » existe depuis le 1er janvier, plus récent que la version du prototype ; la
    // catégorie « famille », elle, est reprise de la sauvegarde, plus récente.
    expect(fait).toEqual({ notes: 1, categories: 2, budgets: 1, lignes: 1 })
    expect(t.ecritures).toHaveLength(1)
    expect(m.lire()?.notes.find((n) => n.id === 'garage')?.titre).toBe('Garage')
    expect(m.lire()?.notes.find((n) => n.id === 'jardin')?.categorieId).toBe('jardin')
    expect(ecrites).toHaveLength(1)

    // Rejouer l'import : rien de neuf.
    const encore = await m.importer(lireExportPrototype(exportPrototype, m.lire()!, QUAND))
    expect(encore).toEqual({ notes: 0, categories: 0, budgets: 0, lignes: 0 })
  })
})

describe('renommer une catégorie depuis son titre', () => {
  it('enregistre le nouveau nom, propre, et rien si le nom ne change pas', () => {
    const { t, m } = nouveau()
    expect(m.renommerCategorie('famille', '  Famille   proche ')).toMatchObject({
      nom: 'Famille proche',
      modifieLe: QUAND.instant,
    })
    expect(m.lire()?.categories.find((c) => c.id === 'famille')?.nom).toBe('Famille proche')
    m.renommerCategorie('famille', 'Famille proche')
    expect(t.ecritures).toHaveLength(1)
  })

  it('refuse un nom vide, un nom déjà pris et une catégorie disparue', () => {
    const { t, m } = nouveau()
    expect(() => m.renommerCategorie('famille', '   ')).toThrow(CategorieRefusee)
    expect(() => m.renommerCategorie('famille', 'projets TECH')).toThrow(
      'Une catégorie porte déjà ce nom.',
    )
    expect(() => m.renommerCategorie('inconnue', 'Voyages')).toThrow('n’existe plus')
    expect(t.ecritures).toHaveLength(0)
  })

  it('renomme aussi une catégorie fixe', () => {
    const { m } = nouveau()
    expect(m.renommerCategorie('notes', 'En vrac').nom).toBe('En vrac')
  })
})
