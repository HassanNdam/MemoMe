import {
  CategorieRefusee,
  categoriesFixes,
  creerCategorie,
  creerNote,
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
      ...categoriesFixes(avant),
    ],
    notes: [
      creerNote({ id: 'garage', categorieId: 'famille', titre: 'Garage' }, avant),
      { ...creerNote({ id: 'vieille', titre: 'Dépenses 2022' }, avant), archive: true },
    ],
    budgets: [],
    lignes: [],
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
