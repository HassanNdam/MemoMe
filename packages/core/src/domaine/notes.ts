import { CATEGORIE_NOTES_RAPIDES } from './constantes.ts'
import type { Moment } from './dates.ts'
import { nouvelIdentifiant } from './identifiants.ts'
import type { Case, Jour, Note, Statut } from './types.ts'

export interface NouvelleNote {
  id?: string
  categorieId?: string
  titre?: string
  texte?: string
  cases?: Case[]
  echeance?: Jour | null
  objectif?: boolean
  sources?: string[]
}

/** Ce qu'on peut changer dans une note avec modifierNote. Le statut a sa propre règle. */
export type ChangementsNote = Partial<
  Pick<Note, 'categorieId' | 'titre' | 'texte' | 'cases' | 'echeance' | 'objectif'>
>

/** Levée quand on essaie de modifier une note archivée. */
export class NoteEnLectureSeule extends Error {
  constructor(id: string) {
    super(`La note ${id} est archivée : elle est en lecture seule.`)
    this.name = 'NoteEnLectureSeule'
  }
}

/** Une note neuve : « À faire », dans Notes rapides si aucune catégorie n'est donnée. */
export function creerNote(champs: NouvelleNote, quand: Moment): Note {
  return {
    id: champs.id ?? nouvelIdentifiant(),
    categorieId: champs.categorieId ?? CATEGORIE_NOTES_RAPIDES,
    titre: champs.titre ?? '',
    texte: champs.texte ?? '',
    cases: champs.cases ?? [],
    echeance: champs.echeance ?? null,
    statut: 'afaire',
    faitLe: null,
    objectif: champs.objectif ?? false,
    archive: false,
    sources: champs.sources ?? [],
    creeLe: quand.instant,
    modifieLe: quand.instant,
    supprimeLe: null,
  }
}

function verifierModifiable(note: Note): void {
  if (note.archive) throw new NoteEnLectureSeule(note.id)
}

export function modifierNote(note: Note, changements: ChangementsNote, quand: Moment): Note {
  verifierModifiable(note)
  return { ...note, ...changements, modifieLe: quand.instant }
}

/** Change le statut ; le passage à « Fait » note le jour, qui sert au tableau de bord. */
export function changerStatut(note: Note, statut: Statut, quand: Moment): Note {
  verifierModifiable(note)
  if (note.statut === statut) return note
  return {
    ...note,
    statut,
    faitLe: statut === 'fait' ? quand.jour : null,
    modifieLe: quand.instant,
  }
}

export function ajouterCase(note: Note, texte: string, quand: Moment): Note {
  verifierModifiable(note)
  return { ...note, cases: [...note.cases, { texte, faite: false }], modifieLe: quand.instant }
}

export function basculerCase(note: Note, index: number, quand: Moment): Note {
  verifierModifiable(note)
  if (index < 0 || index >= note.cases.length) throw new RangeError(`Pas de case n° ${index}`)
  const cases = note.cases.map((c, i) => (i === index ? { ...c, faite: !c.faite } : c))
  return { ...note, cases, modifieLe: quand.instant }
}

/** Les cases cochées sur le total, ou null s'il n'y a pas de case. */
export function progression(note: Note): { faites: number; total: number } | null {
  if (!note.cases.length) return null
  return { faites: note.cases.filter((c) => c.faite).length, total: note.cases.length }
}

/** Une note sans titre, sans texte et sans case : on peut la jeter en quittant l'éditeur. */
export function estVide(note: Note): boolean {
  return !note.titre.trim() && !note.texte.trim() && note.cases.length === 0
}
