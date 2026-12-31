import {
  CATEGORIE_ARCHIVES,
  CategorieRefusee,
  changerStatut,
  creerCategorie,
  creerNote,
  dansLOrdre,
  estCategorieFixe,
  estVide,
  lireSaisieRapide,
  mettreALaCorbeille,
  modifierCategorie,
  momentDe,
  nomDejaPris,
  placerCategorie,
  restaurer,
  supprimerCategorie,
  type Categorie,
  type Moment,
  type Note,
  type Statut,
  type Vue,
} from '@memome/core'
import { appliquer, type Depot, type Donnees, type Ecriture } from './depot.ts'

export type Horloge = () => Moment

/** Ce que la fenêtre d'une catégorie envoie : id null pour une catégorie neuve. */
export interface FicheCategorie {
  id: string | null
  nom: string
  couleur: string
  vue: Vue
  /** Sa place dans le menu, 0 = en premier. */
  rang: number
}

/**
 * Les données de l'appli et tout ce qui les change. Chaque action applique les règles du cœur,
 * met l'écran à jour tout de suite, puis écrit dans le dépôt (IndexedDB).
 *
 * Une note neuve reste un brouillon, en mémoire seulement, tant qu'on n'y a rien écrit :
 * « Nouvelle note » puis retour ne laisse pas de note vide derrière soi.
 */
export class Magasin {
  private readonly depot: Depot
  private readonly horloge: Horloge
  private donnees: Donnees | null
  private readonly brouillons = new Map<string, Note>()
  /** Les notes ouvertes dans un éditeur, et combien de fois (StrictMode monte deux fois). */
  private readonly ouvertes = new Map<string, number>()
  private vue: Donnees | null = null
  private readonly abonnes = new Set<() => void>()
  private enAttente = 0
  /** Une lecture impossible (navigation privée, stockage bloqué) : l'appli ne peut pas s'ouvrir. */
  private erreurLecture: unknown = null
  private readonly ecouteursErreur = new Set<(e: unknown) => void>()

  constructor(depot: Depot, horloge: Horloge = momentDe) {
    this.depot = depot
    this.horloge = horloge
    this.donnees = depot.immediates()
    this.calculerVue()
  }

  /* ---------- Lecture, pour useSyncExternalStore ---------- */

  /** Branche le dépôt ; renvoie de quoi le débrancher. */
  demarrer = (): (() => void) =>
    this.depot.surveiller(
      (d) => {
        // Pendant une écriture, l'écran montre déjà son résultat : une relecture faite avant
        // qu'elle soit finie le ferait reculer un instant.
        if (this.enAttente) return
        this.donnees = d
        this.publier()
      },
      (e) => {
        this.erreurLecture = e
        this.publier()
      },
    )

  abonner = (rappel: () => void): (() => void) => {
    this.abonnes.add(rappel)
    return () => this.abonnes.delete(rappel)
  }

  /** Toutes les données, brouillons compris ; null tant qu'elles ne sont pas lues. */
  lire = (): Donnees | null => this.vue

  /** L'erreur qui empêche de lire la base, ou null. */
  lireErreur = (): unknown => this.erreurLecture

  /** Prévient quand une écriture échoue ; l'appli le dit par un message. */
  ecouterErreursEcriture = (rappel: (e: unknown) => void): (() => void) => {
    this.ecouteursErreur.add(rappel)
    return () => this.ecouteursErreur.delete(rappel)
  }

  private calculerVue() {
    const d = this.donnees
    this.vue =
      d && this.brouillons.size ? { ...d, notes: [...d.notes, ...this.brouillons.values()] } : d
  }

  private publier() {
    this.calculerVue()
    for (const rappel of this.abonnes) rappel()
  }

  private exiger(): Donnees {
    if (!this.donnees) throw new Error('Les données ne sont pas encore lues.')
    return this.donnees
  }

  private async ecrire(e: Ecriture): Promise<void> {
    this.donnees = appliquer(this.exiger(), e)
    this.publier()
    this.enAttente++
    try {
      await this.depot.ecrire(e)
    } catch (erreur) {
      for (const rappel of this.ecouteursErreur) rappel(erreur)
    } finally {
      this.enAttente--
    }
  }

  private stockee(id: string): Note | undefined {
    return this.donnees?.notes.find((n) => n.id === id)
  }

  /** Une note enregistrée qu'on a le droit de changer : ni à la corbeille, ni archivée. */
  private modifiable(id: string): Note | undefined {
    const n = this.stockee(id)
    return n && !n.supprimeLe && !n.archive ? n : undefined
  }

  /* ---------- Notes ---------- */

  /**
   * La saisie rapide de l'accueil : « Appeler le garage #perso @15/01 ».
   * Renvoie la note enregistrée, ou null s'il ne reste pas de titre.
   */
  noter = (texte: string): Note | null => {
    const d = this.exiger()
    const quand = this.horloge()
    const rangeables = d.categories.filter((c) => c.id !== CATEGORIE_ARCHIVES)
    const s = lireSaisieRapide(texte, rangeables, quand.jour)
    if (!s.titre) return null
    const note = creerNote(
      { titre: s.titre, categorieId: s.categorieId ?? undefined, echeance: s.echeance },
      quand,
    )
    void this.ecrire({ notes: [note] })
    return note
  }

  /** Une note vide, en brouillon : elle s'enregistre dès qu'on y écrit quelque chose. */
  nouvelleNote = (categorieId?: string): Note => {
    const valide = categorieId && categorieId !== CATEGORIE_ARCHIVES ? categorieId : undefined
    const note = creerNote({ categorieId: valide }, this.horloge())
    this.brouillons.set(note.id, note)
    this.publier()
    return note
  }

  /** Ce que l'éditeur envoie pendant la frappe. Une note à la corbeille ne revient pas ainsi. */
  enregistrerNote = (note: Note): void => {
    const stockee = this.stockee(note.id)
    const brouillon = this.brouillons.get(note.id)
    if (!stockee && !brouillon) return
    if (stockee && (stockee.supprimeLe || stockee.archive)) return
    if (brouillon) {
      this.brouillons.delete(note.id)
      if (estVide(note)) {
        this.brouillons.set(note.id, note)
        this.publier()
        return
      }
    }
    void this.ecrire({ notes: [{ ...note, supprimeLe: null, archive: false }] })
  }

  /** Pour le glisser-déposer du tableau. */
  changerStatut = (id: string, statut: Statut): void => {
    const n = this.modifiable(id)
    if (!n) return
    const changee = changerStatut(n, statut, this.horloge())
    if (changee !== n) void this.ecrire({ notes: [changee] })
  }

  /** Met la note à la corbeille. Renvoie false pour un brouillon, simplement oublié. */
  jeterNote = (id: string): boolean => {
    if (this.brouillons.delete(id)) {
      this.publier()
      return false
    }
    const n = this.stockee(id)
    if (!n || n.supprimeLe || n.archive) return false
    void this.ecrire({ notes: [mettreALaCorbeille(n, this.horloge())] })
    return true
  }

  restaurerNote = (id: string): void => {
    const n = this.stockee(id)
    if (n?.supprimeLe) void this.ecrire({ notes: [restaurer(n, this.horloge())] })
  }

  /** Un éditeur s'ouvre sur cette note. */
  ouvrirNote = (id: string): void => {
    this.ouvertes.set(id, (this.ouvertes.get(id) ?? 0) + 1)
  }

  /**
   * Un éditeur se ferme. Si plus aucun ne montre la note et qu'elle est vide, elle disparaît :
   * le brouillon est oublié, une note vidée part à la corbeille.
   */
  quitterNote = (id: string): void => {
    const reste = (this.ouvertes.get(id) ?? 1) - 1
    if (reste > 0) this.ouvertes.set(id, reste)
    else this.ouvertes.delete(id)
    // Attendre un tour : StrictMode démonte et remonte aussitôt le même éditeur.
    setTimeout(() => {
      if (this.ouvertes.has(id)) return
      const brouillon = this.brouillons.get(id)
      if (brouillon) {
        this.brouillons.delete(id)
        this.publier()
        return
      }
      const n = this.modifiable(id)
      if (n && estVide(n)) void this.ecrire({ notes: [mettreALaCorbeille(n, this.horloge())] })
    }, 0)
  }

  /* ---------- Catégories ---------- */

  /**
   * Crée ou modifie une catégorie et la met à sa place dans le menu.
   * Lève CategorieRefusee pour un nom vide ou déjà pris.
   */
  enregistrerCategorie = (fiche: FicheCategorie): Categorie => {
    const d = this.exiger()
    const quand = this.horloge()
    if (nomDejaPris(fiche.nom, d.categories, fiche.id)) {
      throw new CategorieRefusee('Une catégorie porte déjà ce nom.')
    }
    const existante = fiche.id
      ? d.categories.find((c) => c.id === fiche.id && !c.supprimeLe)
      : undefined
    if (fiche.id && !existante) throw new CategorieRefusee('Cette catégorie n’existe plus.')
    const { nom, couleur, vue } = fiche
    const categorie = existante
      ? modifierCategorie(existante, { nom, couleur, vue }, quand)
      : creerCategorie(
          {
            nom,
            couleur,
            vue,
            ordre: Math.max(-1, ...dansLOrdre(d.categories).map((c) => c.ordre)) + 1,
          },
          quand,
        )
    const placees = placerCategorie(
      appliquer(d, { categories: [categorie] }).categories,
      categorie.id,
      fiche.rang,
      quand,
    )
    const finale = placees.find((c) => c.id === categorie.id) ?? categorie
    void this.ecrire({ categories: [finale, ...placees.filter((c) => c.id !== categorie.id)] })
    return finale
  }

  /** L'affichage choisi sur l'écran d'une catégorie devient le sien. */
  changerVue = (id: string, vue: Vue): void => {
    const c = this.donnees?.categories.find((k) => k.id === id && !k.supprimeLe)
    if (!c || c.vue === vue || c.vue === 'argent') return
    void this.ecrire({ categories: [modifierCategorie(c, { vue }, this.horloge())] })
  }

  /** Supprime une catégorie ; ses notes vont dans Notes rapides. Renvoie combien ont bougé. */
  supprimerCategorie = (id: string): number => {
    const d = this.exiger()
    const c = d.categories.find((k) => k.id === id && !k.supprimeLe)
    if (!c) return 0
    if (estCategorieFixe(id)) throw new CategorieRefusee(`« ${c.nom} » ne peut pas être supprimée.`)
    const { categorie, notesDeplacees } = supprimerCategorie(c, d.notes, this.horloge())
    void this.ecrire({ categories: [categorie], notes: notesDeplacees })
    return notesDeplacees.filter((n) => !n.supprimeLe).length
  }
}

/** Ce que les écrans peuvent faire, par useActions(). */
export type Actions = Pick<
  Magasin,
  | 'noter'
  | 'nouvelleNote'
  | 'enregistrerNote'
  | 'changerStatut'
  | 'jeterNote'
  | 'restaurerNote'
  | 'ouvrirNote'
  | 'quitterNote'
  | 'enregistrerCategorie'
  | 'changerVue'
  | 'supprimerCategorie'
>
