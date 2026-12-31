import { CATEGORIE_NOTES_RAPIDES, CATEGORIES_FIXES } from './constantes.ts'
import type { Moment } from './dates.ts'
import { nouvelIdentifiant } from './identifiants.ts'
import type { Categorie, Note, Vue } from './types.ts'

export interface NouvelleCategorie {
  id?: string
  nom: string
  couleur: string
  vue?: Vue
  ordre: number
}

/** Levée pour une action refusée sur une catégorie (nom vide, catégorie fixe…). */
export class CategorieRefusee extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CategorieRefusee'
  }
}

export const estCategorieFixe = (id: string): boolean => CATEGORIES_FIXES.some((c) => c.id === id)

function nomValide(nom: string): string {
  const propre = nom.trim().replace(/\s+/g, ' ')
  if (!propre) throw new CategorieRefusee('Une catégorie a besoin d’un nom.')
  return propre
}

export function creerCategorie(champs: NouvelleCategorie, quand: Moment): Categorie {
  return {
    id: champs.id ?? nouvelIdentifiant(),
    nom: nomValide(champs.nom),
    couleur: champs.couleur,
    vue: champs.vue ?? 'liste',
    ordre: champs.ordre,
    modifieLe: quand.instant,
    supprimeLe: null,
  }
}

/** Les catégories fixes (Notes rapides, Argent, Archives), à créer si elles manquent. */
export function categoriesFixes(quand: Moment): Categorie[] {
  return CATEGORIES_FIXES.map((c, i) => creerCategorie({ ...c, ordre: 1000 + i }, quand))
}

export function renommerCategorie(categorie: Categorie, nom: string, quand: Moment): Categorie {
  return { ...categorie, nom: nomValide(nom), modifieLe: quand.instant }
}

/**
 * Supprime une catégorie : elle part à la corbeille et ses notes vont dans Notes rapides.
 * Renvoie la catégorie et les seules notes déplacées, qui sont à enregistrer.
 */
export function supprimerCategorie(
  categorie: Categorie,
  notes: readonly Note[],
  quand: Moment,
): { categorie: Categorie; notesDeplacees: Note[] } {
  if (estCategorieFixe(categorie.id)) {
    throw new CategorieRefusee(`« ${categorie.nom} » fait partie des catégories fixes.`)
  }
  const notesDeplacees = notes
    .filter((n) => n.categorieId === categorie.id)
    .map((n) => ({ ...n, categorieId: CATEGORIE_NOTES_RAPIDES, modifieLe: quand.instant }))
  return {
    categorie: { ...categorie, supprimeLe: quand.instant, modifieLe: quand.instant },
    notesDeplacees,
  }
}
