// Le vocabulaire de MemoMe. Ces types ne dépendent de rien : l'appli web, l'API (par l'import)
// et plus tard l'appli iOS parlent tous la même langue.

/** Une date du calendrier, sans heure : « 2027-01-15 ». */
export type Jour = string

/** Un instant précis, en ISO 8601 UTC : « 2027-01-15T08:30:00.000Z ». */
export type Instant = string

/** Un mois : « 2027-01 ». */
export type CleMois = string

/** Un montant en centimes d'euro, toujours entier : les sommes tombent juste au centime. */
export type Centimes = number

/** Où en est une note. */
export type Statut = 'afaire' | 'encours' | 'fait'

/** Comment une catégorie s'affiche. */
export type Vue = 'liste' | 'tableau' | 'argent'

/**
 * Ce que porte tout élément enregistré sur l'appareil puis synchronisé (ADR-0005) :
 * un identifiant créé sur l'appareil, la date de la dernière modification et,
 * s'il est à la corbeille, la date de suppression.
 */
export interface Element {
  id: string
  modifieLe: Instant
  supprimeLe: Instant | null
}

/** Une case à cocher dans une note. */
export interface Case {
  texte: string
  faite: boolean
}

export interface Note extends Element {
  categorieId: string
  titre: string
  texte: string
  cases: Case[]
  echeance: Jour | null
  statut: Statut
  /** Le jour où la note est passée à « Fait » ; null sinon. */
  faitLe: Jour | null
  /** Une note étoilée est un objectif. */
  objectif: boolean
  /** Une note archivée est en lecture seule. */
  archive: boolean
  /** D'où vient la note : « Notes iPhone », « Trello »… */
  sources: string[]
  creeLe: Instant
}

export interface Categorie extends Element {
  nom: string
  /** Couleur de la pastille, en hexadécimal. */
  couleur: string
  vue: Vue
  ordre: number
}

/** Le budget d'une année : ce qui est prévu chaque mois. */
export interface Budget extends Element {
  annee: number
  titre: string
  /** Prévu par mois pour chacun des 5 groupes de dépenses, dans l'ordre de GROUPES_DEPENSES. */
  cibles: Centimes[]
  /** Épargne prévue par mois. */
  epargne: Centimes
  archive: boolean
}

/**
 * Le genre d'une ligne de budget.
 * Un « mouvement » est de l'argent qui entre sans être un revenu (repris sur l'épargne,
 * reçu pour quelqu'un d'autre) : il est gardé, mais hors des totaux.
 */
export type Genre = 'depense' | 'entree' | 'epargne' | 'mouvement'

/**
 * Où range-t-on une ligne. Le groupe est un numéro dans GROUPES_DEPENSES (dépense)
 * ou dans TYPES_ENTREES (entrée) ; il vaut 0 pour l'épargne et les mouvements.
 */
export interface Classement {
  genre: Genre
  groupe: number
}

/**
 * Un libellé que l'utilisateur a rangé à la main : « Zizou » va dans Famille & entraide.
 * La prochaine ligne qui porte ce libellé sera rangée pareil. Son identifiant est fait de la
 * rubrique et de la clé du libellé : deux appareils qui apprennent le même mot écrivent la même
 * ligne, sans doublon (ADR-0005).
 */
export interface MotAppris extends Element, Classement {
  /** Les entrées et les dépenses apprennent à part : « Paris » est un gain ou une mise. */
  rubrique: 'entree' | 'depense'
  /** Le libellé sans accents ni ponctuation : « Resto (midi) » donne « resto ». */
  cle: string
}

/** Une ligne d'un mois, telle que tapée dans les notes : « Courses:45 », « Taxi:25k ». */
export interface LigneBudget extends Element, Classement {
  mois: CleMois
  libelle: string
  /** La valeur telle que tapée : « 25k », « 59€+50€ ». */
  valeur: string
  /** Le montant en euros, converti si besoin. */
  centimes: Centimes
  /** La part tapée en FCFA (0 si tout est en euros), pour la montrer telle quelle. */
  fcfa: number
  /** Sa place dans le mois, dans l'ordre de saisie, comme dans la note. */
  ordre: number
}
