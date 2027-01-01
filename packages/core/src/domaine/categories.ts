import { cleDeLibelle } from '../classement/cle.ts'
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

/**
 * L'instant des catégories fixes : le même sur tous les appareils, et plus ancien que tout.
 * Un appareil neuf qui les crée n'écrase donc jamais, à la synchronisation, un changement
 * fait ailleurs (leur place dans le menu, par exemple).
 */
export const ORIGINE_FIXES: Moment = { instant: '2000-01-01T00:00:00.000Z', jour: '2000-01-01' }

/** Les catégories fixes (Notes rapides, Argent, Archives), à créer si elles manquent. */
export function categoriesFixes(): Categorie[] {
  return CATEGORIES_FIXES.map((c, i) => creerCategorie({ ...c, ordre: 1000 + i }, ORIGINE_FIXES))
}

export function renommerCategorie(categorie: Categorie, nom: string, quand: Moment): Categorie {
  return { ...categorie, nom: nomValide(nom), modifieLe: quand.instant }
}

/** Ce qu'on peut changer dans une catégorie avec modifierCategorie. */
export type ChangementsCategorie = Partial<Pick<Categorie, 'nom' | 'couleur' | 'vue'>>

/** Change le nom, la couleur ou l'affichage. La catégorie Argent garde son affichage. */
export function modifierCategorie(
  categorie: Categorie,
  changements: ChangementsCategorie,
  quand: Moment,
): Categorie {
  const { nom, couleur, vue } = changements
  const argent = categorie.vue === 'argent'
  if (!argent && vue === 'argent') {
    throw new CategorieRefusee('L’affichage « argent » est réservé à la catégorie Argent.')
  }
  return {
    ...categorie,
    nom: nom === undefined ? categorie.nom : nomValide(nom),
    couleur: couleur ?? categorie.couleur,
    vue: argent ? 'argent' : (vue ?? categorie.vue),
    modifieLe: quand.instant,
  }
}

/**
 * Vrai quand une autre catégorie en usage porte déjà ce nom, aux accents et aux signes près :
 * « Santé » et « sante » se confondraient dans la saisie rapide (#sante).
 */
export function nomDejaPris(
  nom: string,
  categories: readonly Pick<Categorie, 'id' | 'nom' | 'supprimeLe'>[],
  saufId: string | null = null,
): boolean {
  const cle = cleDeLibelle(nom)
  return categories.some((c) => !c.supprimeLe && c.id !== saufId && cleDeLibelle(c.nom) === cle)
}

/** Les catégories en usage, dans l'ordre du menu. */
export const dansLOrdre = <T extends Pick<Categorie, 'ordre' | 'supprimeLe'>>(
  categories: readonly T[],
): T[] => categories.filter((c) => !c.supprimeLe).toSorted((a, b) => a.ordre - b.ordre)

/**
 * Met une catégorie à la place `rang` (0 = en premier) dans le menu et renumérote les autres.
 * Renvoie seulement les catégories dont la place a changé : ce sont elles qu'on enregistre.
 */
export function placerCategorie(
  categories: readonly Categorie[],
  id: string,
  rang: number,
  quand: Moment,
): Categorie[] {
  const ordonnees = dansLOrdre(categories)
  const deplacee = ordonnees.find((c) => c.id === id)
  if (!deplacee) throw new CategorieRefusee(`La catégorie ${id} n’existe pas.`)
  const autres = ordonnees.filter((c) => c.id !== id)
  const place = Math.max(0, Math.min(Math.trunc(rang), autres.length))
  autres.splice(place, 0, deplacee)
  return autres
    .map((c, i) => (c.ordre === i ? c : { ...c, ordre: i, modifieLe: quand.instant }))
    .filter((c, i) => c !== autres[i])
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
