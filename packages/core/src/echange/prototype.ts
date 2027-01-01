// La lecture d'une sauvegarde du prototype (la V1, « Copier une sauvegarde »), pour l'importer
// dans MemoMe. Le prototype range tout dans des notes (les budgets aussi) et les lignes des mois
// dans un objet { "2026-01": [...] }, en euros décimaux ; MemoMe a ses cinq listes, en centimes.
//
// Rejouer l'import ne double rien : chaque élément garde un identifiant tiré du prototype, et
// sa date de modification est celle du prototype. La version la plus récente gagne, comme à la
// synchronisation : un import plus ancien que ce qu'on a changé depuis dans MemoMe ne l'écrase pas.
import { estClassementValide } from '../classement/classer.ts'
import { cleDeLibelle } from '../classement/cle.ts'
import { idDuBudget } from '../domaine/budget.ts'
import { estCategorieFixe } from '../domaine/categories.ts'
import {
  CATEGORIE_ARCHIVES,
  CATEGORIE_NOTES_RAPIDES,
  GROUPES_DEPENSES,
} from '../domaine/constantes.ts'
import { lireJour, type Moment } from '../domaine/dates.ts'
import { estMoisValide } from '../domaine/lignes.ts'
import type {
  Budget,
  Categorie,
  Centimes,
  CleMois,
  Genre,
  Instant,
  LigneBudget,
  Note,
  Statut,
  Vue,
} from '../domaine/types.ts'
import { lireMontant } from '../montants/lecture.ts'
import type { Listes } from './sauvegarde.ts'

/** Levée quand le texte ou le fichier n'est pas une sauvegarde du prototype. */
export class ExportIllisible extends Error {
  constructor(message = 'Ce n’est pas une sauvegarde du prototype MemoMe.') {
    super(message)
    this.name = 'ExportIllisible'
  }
}

/** Ce que l'import va apporter, pour l'annoncer avant de le faire. */
export interface ResumeImport {
  /** Les notes en usage. */
  notes: number
  /** Les notes d'origine, en lecture seule dans Archives. */
  archives: number
  /** Les catégories qui n'existent pas encore dans MemoMe. */
  categories: number
  budgets: number
  mois: number
  lignes: number
  premierMois: CleMois | null
  dernierMois: CleMois | null
  /**
   * Les mois où MemoMe a déjà des lignes tapées à la main : l'import ajoute les siennes à côté,
   * il faut alors vérifier les totaux.
   */
  moisDejaRemplis: CleMois[]
  /** Ce qui n'a pas pu être lu (ligne sans montant, note vide…), laissé de côté. */
  ignores: number
}

export interface LectureExport {
  listes: Omit<Listes, 'dictionnaire'>
  resume: ResumeImport
}

/** Ce que MemoMe a déjà : l'import y rattache ses catégories, ses budgets et ses lignes. */
export type Existantes = Pick<Listes, 'categories' | 'budgets' | 'lignes'>

/** Les catégories de départ du prototype, quand la sauvegarde ne donne que leur identifiant. */
const CATEGORIES_DU_PROTOTYPE: Record<string, { nom: string; couleur: string; vue: Vue }> = {
  famille: { nom: 'Famille', couleur: '#B0567A', vue: 'tableau' },
  perso: { nom: 'Perso & maison', couleur: '#3F72AF', vue: 'tableau' },
  carriere: { nom: 'Carrière & formation', couleur: '#5E8C61', vue: 'tableau' },
  freelance: { nom: 'Freelance & business', couleur: '#C77B30', vue: 'tableau' },
  tech: { nom: 'Projets tech', couleur: '#2E8A8A', vue: 'tableau' },
  idees: { nom: 'Idées & livres', couleur: '#8667B5', vue: 'liste' },
}

const GENRES: Record<string, Genre> = { d: 'depense', r: 'entree', s: 'epargne', m: 'mouvement' }
const STATUTS: readonly Statut[] = ['afaire', 'encours', 'fait']
const VUES: readonly Vue[] = ['liste', 'tableau', 'argent']
/** Les identifiants tiennent dans une colonne de 64 caractères, côté serveur. */
const LONGUEUR_ID = 64

type Brut = Record<string, unknown>

const estObjet = (v: unknown): v is Brut => typeof v === 'object' && v !== null && !Array.isArray(v)
const texte = (v: unknown): string => (typeof v === 'string' ? v : '')
const nombre = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null
const jourValide = (v: unknown): string | null => (typeof v === 'string' && lireJour(v) ? v : null)
const enCentimes = (euros: number): Centimes => Math.round(euros * 100)

/** Un instant lisible, remis au format ISO de MemoMe ; sinon null. */
function instantValide(v: unknown): Instant | null {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(v)) return null
  const ms = Date.parse(v)
  return Number.isNaN(ms) ? null : new Date(ms).toISOString()
}

/** Un jour du prototype devient un instant à midi UTC : le même jour sous tous les fuseaux d'Europe et d'Afrique. */
const midi = (jour: string): Instant => `${jour}T12:00:00.000Z`

/** Quand un élément du prototype a été modifié pour la dernière fois, si on le sait. */
function modifieLeDe(n: Brut): Instant | null {
  const ms = nombre(n.majT)
  if (ms !== null && ms > 0) return new Date(ms).toISOString()
  const jour = jourValide(n.maj)
  return jour ? midi(jour) : null
}

/** Un identifiant sûr : celui du prototype s'il convient, sinon une empreinte courte et stable. */
function identifiant(brut: string): string {
  const propre = brut.trim()
  if (propre && propre.length <= LONGUEUR_ID) return propre
  // FNV-1a : la même entrée donne toujours la même empreinte, rejouer l'import ne double rien.
  let h = 0x811c9dc5
  for (const c of propre) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0
  return `p-${h.toString(16).padStart(8, '0')}-${propre.length}`
}

function lireJson(brut: unknown): Brut {
  let donnees = brut
  if (typeof brut === 'string') {
    try {
      donnees = JSON.parse(brut)
    } catch {
      throw new ExportIllisible('Ce texte n’est pas du JSON : colle la sauvegarde entière.')
    }
  }
  if (!estObjet(donnees) || !Array.isArray(donnees.notes)) throw new ExportIllisible()
  return donnees
}

/**
 * Lit une sauvegarde du prototype (texte collé ou objet déjà lu) et la traduit en listes de
 * MemoMe, prêtes à fusionner avec ce que l'appareil a déjà.
 */
export function lireExportPrototype(
  brut: unknown,
  existantes: Existantes,
  quand: Moment,
): LectureExport {
  const d = lireJson(brut)
  const notesBrutes = (d.notes as unknown[]).filter(estObjet)
  let ignores = (d.notes as unknown[]).length - notesBrutes.length

  // La date des éléments qui n'en ont pas (catégories, lignes) : celle de la sauvegarde, sinon
  // la note la plus récente. Rejouer le même import donne donc les mêmes dates.
  const reference =
    instantValide(d.exporte) ??
    notesBrutes
      .map(modifieLeDe)
      .filter((i): i is Instant => i !== null)
      .toSorted()
      .at(-1) ??
    quand.instant

  /* ---------- Catégories ---------- */
  const vivantes = existantes.categories.filter((c) => !c.supprimeLe)
  const catsBrutes = Array.isArray(d.cats) ? d.cats.filter(estObjet) : []
  const decrites = new Map(catsBrutes.map((c) => [texte(c.id), c]))
  const utilisees = [
    ...catsBrutes.map((c) => texte(c.id)),
    ...notesBrutes.filter((n) => n.type !== 'budget').map((n) => texte(n.cat)),
  ].filter((id, i, tous) => id && tous.indexOf(id) === i)
  const rangees = vivantes.filter((c) => c.ordre < 1000)
  let ordre = Math.max(-1, ...rangees.map((c) => c.ordre)) + 1
  const correspondance = new Map<string, string>()
  const categories: Categorie[] = []
  for (const idProto of utilisees) {
    if (estCategorieFixe(idProto)) {
      correspondance.set(idProto, idProto)
      continue
    }
    const decrite = decrites.get(idProto)
    const defaut = CATEGORIES_DU_PROTOTYPE[idProto]
    const nom = texte(decrite?.nom).trim() || defaut?.nom || idProto
    const vue = VUES.includes(decrite?.vue as Vue)
      ? (decrite?.vue as Vue)
      : (defaut?.vue ?? 'liste')
    const couleur = /^#[0-9a-f]{6}$/i.test(texte(decrite?.c))
      ? texte(decrite?.c)
      : (defaut?.couleur ?? '#8A857C')
    const id = identifiant(idProto)
    // Une catégorie de même nom existe déjà dans MemoMe (créée à la main) : les notes y vont.
    const memeNom = vivantes.find((c) => c.id !== id && cleDeLibelle(c.nom) === cleDeLibelle(nom))
    if (memeNom) {
      correspondance.set(idProto, memeNom.id)
      continue
    }
    correspondance.set(idProto, id)
    const deja = vivantes.find((c) => c.id === id)
    categories.push({
      id,
      nom,
      couleur,
      vue: vue === 'argent' ? 'liste' : vue,
      ordre: deja?.ordre ?? ordre++,
      modifieLe: reference,
      supprimeLe: null,
    })
  }
  const nouvellesCategories = categories.filter(
    (c) => !existantes.categories.some((e) => e.id === c.id),
  ).length

  /* ---------- Notes et budgets ---------- */
  const notes: Note[] = []
  const budgets: Budget[] = []
  for (const n of notesBrutes) {
    const modifieLe = modifieLeDe(n) ?? reference
    const archive = n.archive === true || n.cat === CATEGORIE_ARCHIVES
    if (n.type === 'budget') {
      const annee = nombre(n.annee)
      if (annee === null || !Number.isInteger(annee) || annee < 1900 || annee > 2200) {
        ignores++
        continue
      }
      const existant = existantes.budgets.find((b) => b.annee === annee && !b.supprimeLe)
      const cibles = Array.isArray(n.cibles) ? n.cibles : []
      budgets.push({
        id: existant?.id ?? idDuBudget(annee),
        annee,
        titre: texte(n.titre).trim() || `Budget ${annee}`,
        cibles: GROUPES_DEPENSES.map((_, i) => Math.max(0, enCentimes(nombre(cibles[i]) ?? 0))),
        epargne: Math.max(0, enCentimes(nombre(n.epargne) ?? 0)),
        archive,
        modifieLe,
        supprimeLe: null,
      })
      continue
    }
    if (n.type !== undefined && n.type !== 'note') {
      ignores++
      continue
    }
    const corps = texte(n.texte)
    const cases = (Array.isArray(n.liste) ? n.liste : []).filter(estObjet).flatMap((c) => {
      const t = texte(c.t).trim()
      return t ? [{ texte: t, faite: c.ok === true }] : []
    })
    const titre =
      texte(n.titre).trim() ||
      corps
        .split('\n')
        .find((l) => l.trim())
        ?.trim() ||
      ''
    const idBrut = texte(n.id) || (typeof n.id === 'number' ? String(n.id) : '')
    if (!idBrut || (!titre && !cases.length)) {
      ignores++
      continue
    }
    const statut = STATUTS.includes(n.statut as Statut) ? (n.statut as Statut) : 'afaire'
    const cree = jourValide(n.cree)
    notes.push({
      id: identifiant(idBrut),
      categorieId: archive
        ? CATEGORIE_ARCHIVES
        : (correspondance.get(texte(n.cat)) ?? CATEGORIE_NOTES_RAPIDES),
      titre,
      texte: corps,
      cases,
      echeance: jourValide(n.echeance),
      statut,
      faitLe: statut === 'fait' ? (jourValide(n.faitLe) ?? jourValide(n.maj)) : null,
      objectif: n.objectif === true,
      archive,
      sources: (Array.isArray(n.sources) ? n.sources : []).filter(
        (s): s is string => typeof s === 'string' && s.trim() !== '',
      ),
      creeLe: cree ? midi(cree) : modifieLe,
      modifieLe,
      supprimeLe: null,
    })
  }

  /* ---------- Lignes des mois ---------- */
  const lignes: LigneBudget[] = []
  const moisBruts = estObjet(d.mois) ? d.mois : {}
  const moisLus = Object.keys(moisBruts).filter(estMoisValide).toSorted()
  for (const mois of moisLus) {
    const liste = moisBruts[mois]
    if (!Array.isArray(liste)) continue
    liste.forEach((x: unknown, ordreDansLeMois) => {
      const ligne = estObjet(x) ? lireLigne(x, mois, ordreDansLeMois, reference) : null
      if (ligne) lignes.push(ligne)
      else ignores++
    })
  }
  const importees = new Set(lignes.map((l) => l.id))
  const moisImportes = new Set(lignes.map((l) => l.mois))
  const moisDejaRemplis = [
    ...new Set(
      existantes.lignes
        .filter((l) => !l.supprimeLe && moisImportes.has(l.mois) && !importees.has(l.id))
        .map((l) => l.mois),
    ),
  ].toSorted()

  const moisAvecLignes = [...moisImportes].toSorted()
  return {
    listes: { categories, notes, budgets, lignes },
    resume: {
      notes: notes.filter((n) => !n.archive).length,
      archives: notes.filter((n) => n.archive).length,
      categories: nouvellesCategories,
      budgets: budgets.length,
      mois: moisAvecLignes.length,
      lignes: lignes.length,
      premierMois: moisAvecLignes[0] ?? null,
      dernierMois: moisAvecLignes.at(-1) ?? null,
      moisDejaRemplis,
      ignores,
    },
  }
}

/** Une ligne du prototype : { l: libellé, v: valeur tapée, e: euros, k: genre, g: groupe }. */
function lireLigne(x: Brut, mois: CleMois, ordre: number, modifieLe: Instant): LigneBudget | null {
  const libelle = texte(x.l).trim().replace(/\s+/g, ' ')
  const genre = GENRES[texte(x.k)]
  if (!libelle || !genre) return null
  const groupe = genre === 'depense' || genre === 'entree' ? (nombre(x.g) ?? -1) : 0
  if (!estClassementValide({ genre, groupe })) return null
  const valeur = texte(x.v).trim() || (typeof x.v === 'number' ? String(x.v) : '')
  const lu = lireMontant(valeur)
  // Le montant en euros du prototype fait foi : il a été vérifié au centime contre l'Excel.
  const euros = nombre(x.e)
  const centimes = euros !== null ? enCentimes(euros) : lu?.centimes
  if (centimes === undefined) return null
  const idBrut = texte(x.id) || (typeof x.id === 'number' ? String(x.id) : String(ordre))
  return {
    id: identifiant(`${mois}-${idBrut}`),
    mois,
    libelle,
    valeur: valeur || String(centimes / 100),
    centimes,
    fcfa: lu?.fcfa ?? 0,
    genre,
    groupe,
    ordre,
    modifieLe,
    supprimeLe: null,
  }
}
