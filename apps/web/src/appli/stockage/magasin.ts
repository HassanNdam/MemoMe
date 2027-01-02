import {
  CATEGORIE_ARCHIVES,
  CategorieRefusee,
  changerCible,
  changerEpargne,
  changerStatut,
  cleDeLibelle,
  creerBudget as fabriquerBudget,
  creerCategorie,
  creerLigne,
  creerNote,
  dansLOrdre,
  dictionnaireDe,
  estCategorieFixe,
  estVide,
  lireSaisieDuMois,
  lireSaisieRapide,
  mettreALaCorbeille,
  modifierCategorie,
  modifierLigne,
  momentDe,
  nomDejaPris,
  placerCategorie,
  plusRecents,
  renommerCategorie as renommer,
  restaurer,
  retenir,
  supprimerCategorie,
  type Budget,
  type Categorie,
  type Centimes,
  type LectureExport,
  type ChangementsLigne,
  type CleMois,
  type LigneBudget,
  type Moment,
  type Note,
  type Rubrique,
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

/** Ce que la saisie d'un mois a donné : les lignes ajoutées, et ce qui reste à corriger. */
export interface ResultatSaisie {
  ajoutees: LigneBudget[]
  /** Les lignes non comprises, telles que tapées : elles restent dans le champ. */
  nonComprises: string[]
  /** Les libellés sans montant (« Cursor: »), laissés de côté. */
  sansMontant: string[]
  /** Les lignes de total (T:), recalculées au lieu d'être reprises. */
  totauxIgnores: number
}

/** Ce qu'une correction a changé. */
export interface ResultatCorrection {
  ligne: LigneBudget
  /** Le classement a changé : le dictionnaire a retenu le libellé. */
  reclassee: boolean
  /** Les autres lignes du même libellé dans le mois, rangées avec elle. */
  suivantes: number
}

/** Ce qu'on change dans le budget d'une année : un des 5 groupes, ou l'épargne. */
export type Poste = number | 'epargne'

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
  private readonly ecouteursEcriture = new Set<() => void>()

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

  /** Prévient après chaque écriture réussie : la synchronisation s'y branche. */
  ecouterEcritures = (rappel: () => void): (() => void) => {
    this.ecouteursEcriture.add(rappel)
    return () => this.ecouteursEcriture.delete(rappel)
  }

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
      for (const rappel of this.ecouteursEcriture) rappel()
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

  /**
   * Renomme une catégorie depuis son titre, comme on change le titre d'une note.
   * Lève CategorieRefusee pour un nom vide ou déjà pris ; ne réécrit rien si le nom ne change pas.
   */
  renommerCategorie = (id: string, nom: string): Categorie => {
    const d = this.exiger()
    const c = d.categories.find((k) => k.id === id && !k.supprimeLe)
    if (!c) throw new CategorieRefusee('Cette catégorie n’existe plus.')
    if (nomDejaPris(nom, d.categories, id)) {
      throw new CategorieRefusee('Une catégorie porte déjà ce nom.')
    }
    const renommee = renommer(c, nom, this.horloge())
    if (renommee.nom === c.nom) return c
    void this.ecrire({ categories: [renommee] })
    return renommee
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

  /* ---------- Lignes de budget ---------- */

  /**
   * Ce qu'on tape ou colle dans l'écran d'un mois : une ligne (« Courses:45 ») ou un mois entier.
   * Chaque ligne est rangée par le dictionnaire de l'appareil et ajoutée à la fin de son mois.
   */
  ajouterLignes = (
    texte: string,
    mois: CleMois,
    rubrique: Rubrique | null = null,
  ): ResultatSaisie => {
    const d = this.exiger()
    const quand = this.horloge()
    const dictionnaire = dictionnaireDe(d.lignes, d.dictionnaire)
    const saisie = lireSaisieDuMois(texte, { mois, rubrique, dictionnaire })
    const place = placesLibres(d)
    const ajoutees = saisie.lignes
      .filter((l) => !anneeArchivee(d, l.mois))
      .map((l) => creerLigne({ ...l, ordre: place(l.mois) }, quand))
    if (ajoutees.length) void this.ecrire({ lignes: ajoutees })
    return {
      ajoutees,
      nonComprises: saisie.nonComprises,
      sansMontant: saisie.sansMontant,
      totauxIgnores: saisie.totauxIgnores,
    }
  }

  /** Une ligne qu'on a le droit de changer : ni à la corbeille, ni d'une année archivée. */
  private ligneModifiable(id: string): LigneBudget | undefined {
    const d = this.donnees
    const l = d?.lignes.find((x) => x.id === id)
    return d && l && !l.supprimeLe && !anneeArchivee(d, l.mois) ? l : undefined
  }

  /**
   * Corrige une ligne. Quand son classement change, le dictionnaire retient le libellé, et les
   * autres lignes du même libellé dans ce mois, rangées comme elle l'était, la suivent.
   * Lève LigneRefusee pour un libellé vide ou un montant illisible ; null si la ligne a disparu.
   */
  corrigerLigne = (id: string, changements: ChangementsLigne): ResultatCorrection | null => {
    const d = this.exiger()
    const l = this.ligneModifiable(id)
    if (!l) return null
    const quand = this.horloge()
    const corrigee = modifierLigne(l, changements, quand)
    if (corrigee === l) return { ligne: l, reclassee: false, suivantes: 0 }
    const reclassee = corrigee.genre !== l.genre || corrigee.groupe !== l.groupe
    if (!reclassee) {
      void this.ecrire({ lignes: [corrigee] })
      return { ligne: corrigee, reclassee, suivantes: 0 }
    }
    const mot = retenir(corrigee.libelle, corrigee, quand)
    const cle = cleDeLibelle(l.libelle)
    const suivantes =
      cle && cle === cleDeLibelle(corrigee.libelle)
        ? d.lignes
            .filter(
              (x) =>
                x.id !== l.id &&
                !x.supprimeLe &&
                x.mois === l.mois &&
                x.genre === l.genre &&
                x.groupe === l.groupe &&
                cleDeLibelle(x.libelle) === cle,
            )
            .map((x) => modifierLigne(x, { classement: corrigee }, quand))
        : []
    void this.ecrire({ lignes: [corrigee, ...suivantes], dictionnaire: mot ? [mot] : [] })
    return { ligne: corrigee, reclassee, suivantes: suivantes.length }
  }

  /** Met des lignes à la corbeille ; renvoie celles qui y sont allées. */
  jeterLignes = (ids: readonly string[]): string[] => {
    const quand = this.horloge()
    const jetees = ids.flatMap((id) => {
      const l = this.ligneModifiable(id)
      return l ? [mettreALaCorbeille(l, quand)] : []
    })
    if (jetees.length) void this.ecrire({ lignes: jetees })
    return jetees.map((l) => l.id)
  }

  /** Le bouton « Annuler » après une suppression ou un ajout. */
  restaurerLignes = (ids: readonly string[]): void => {
    const quand = this.horloge()
    const d = this.exiger()
    const rendues = d.lignes
      .filter((l) => ids.includes(l.id) && l.supprimeLe && !anneeArchivee(d, l.mois))
      .map((l) => restaurer(l, quand))
    if (rendues.length) void this.ecrire({ lignes: rendues })
  }

  /* ---------- Budgets ---------- */

  /** Le budget vivant d'une année, archivé ou non. */
  private budget(annee: number): Budget | undefined {
    return this.donnees?.budgets.find((b) => b.annee === annee && !b.supprimeLe)
  }

  /**
   * Crée le budget d'une année, avec les montants prévus de l'année d'avant s'il y en a un.
   * Renvoie celui qui existe déjà, le cas échéant.
   */
  creerBudget = (annee: number): Budget => {
    const existant = this.budget(annee)
    if (existant) return existant
    const avant = this.budget(annee - 1)
    const b = fabriquerBudget(
      { annee, cibles: avant?.cibles, epargne: avant?.epargne },
      this.horloge(),
    )
    void this.ecrire({ budgets: [b] })
    return b
  }

  /* ---------- Import depuis le prototype ---------- */

  /**
   * Enregistre ce que la lecture d'une sauvegarde du prototype a donné (lireExportPrototype).
   * Seuls partent les éléments neufs ou plus récents que ceux de l'appareil : rejouer l'import
   * ne double rien, et n'écrase pas ce qui a été changé depuis dans MemoMe.
   */
  importer = async (lecture: LectureExport): Promise<ResultatImport> => {
    const d = this.exiger()
    const { listes } = lecture
    const e = {
      categories: plusRecents(d.categories, listes.categories),
      notes: plusRecents(d.notes, listes.notes),
      budgets: plusRecents(d.budgets, listes.budgets),
      lignes: plusRecents(d.lignes, listes.lignes),
    }
    await this.ecrire(e)
    return {
      notes: e.notes.length,
      categories: e.categories.length,
      budgets: e.budgets.length,
      lignes: e.lignes.length,
    }
  }

  /** Change ce qui est prévu chaque mois pour un groupe de dépenses ou pour l'épargne. */
  changerPrevu = (annee: number, poste: Poste, montant: Centimes): void => {
    const b = this.budget(annee)
    if (!b || b.archive) return
    const avant = poste === 'epargne' ? b.epargne : b.cibles[poste]
    if (avant === montant) return
    const quand = this.horloge()
    const change =
      poste === 'epargne'
        ? changerEpargne(b, montant, quand)
        : changerCible(b, poste, montant, quand)
    void this.ecrire({ budgets: [change] })
  }
}

/* ---------- Import ---------- */

/** Ce qu'un import a vraiment écrit : le neuf et le plus récent, pas ce que MemoMe a déjà. */
export interface ResultatImport {
  notes: number
  categories: number
  budgets: number
  lignes: number
}

/* ---------- Règles partagées par les actions sur l’argent ---------- */

/** Une année dont le budget est archivé : ses lignes sont en lecture seule. */
function anneeArchivee(d: Donnees, mois: CleMois): boolean {
  const annee = Number(mois.slice(0, 4))
  return d.budgets.some((b) => b.annee === annee && b.archive && !b.supprimeLe)
}

/** Les places libres à la fin de chaque mois, dans l'ordre de saisie. */
function placesLibres(d: Donnees): (mois: CleMois) => number {
  const suivante = new Map<CleMois, number>()
  for (const l of d.lignes) suivante.set(l.mois, Math.max(suivante.get(l.mois) ?? 0, l.ordre + 1))
  return (mois) => {
    const n = suivante.get(mois) ?? 0
    suivante.set(mois, n + 1)
    return n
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
  | 'renommerCategorie'
  | 'changerVue'
  | 'supprimerCategorie'
  | 'ajouterLignes'
  | 'corrigerLigne'
  | 'jeterLignes'
  | 'restaurerLignes'
  | 'creerBudget'
  | 'changerPrevu'
  | 'importer'
>
