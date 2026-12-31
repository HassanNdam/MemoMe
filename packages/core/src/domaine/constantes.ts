import type { Statut, Vue } from './types.ts'

/** Les 5 groupes de dépenses, dans un ordre fixe : leur numéro sert de clé partout. */
export const GROUPES_DEPENSES = [
  'Logement & charges fixes',
  'Vie courante',
  'Sorties, voyages & plaisirs',
  'Famille & entraide',
  'Projets, papiers & imprévus',
] as const

/** Les 5 types d'entrées, dans un ordre fixe. */
export const TYPES_ENTREES = [
  'Salaire',
  'Freelance',
  'Aides & AVI',
  'Tontines & remboursements',
  'Exceptionnel',
] as const

export const NOM_EPARGNE = 'Épargne'
export const NOM_MOUVEMENT = "Repris sur l'épargne ou prêté (hors totaux)"

export const STATUTS: readonly { id: Statut; nom: string }[] = [
  { id: 'afaire', nom: 'À faire' },
  { id: 'encours', nom: 'En cours' },
  { id: 'fait', nom: 'Fait' },
]

/** Les catégories qui existent toujours : on ne peut ni les supprimer ni les remplacer. */
export const CATEGORIE_NOTES_RAPIDES = 'notes'
export const CATEGORIE_ARGENT = 'argent'
export const CATEGORIE_ARCHIVES = 'archives'

export const CATEGORIES_FIXES: readonly { id: string; nom: string; couleur: string; vue: Vue }[] = [
  { id: CATEGORIE_NOTES_RAPIDES, nom: 'Notes rapides', couleur: '#8A857C', vue: 'liste' },
  { id: CATEGORIE_ARGENT, nom: 'Argent', couleur: '#6F7F2A', vue: 'argent' },
  { id: CATEGORIE_ARCHIVES, nom: 'Archives', couleur: '#6B675F', vue: 'liste' },
]

/** Une note à la corbeille est effacée pour de bon au bout de 30 jours (ADR-0005). */
export const DUREE_CORBEILLE_JOURS = 30
