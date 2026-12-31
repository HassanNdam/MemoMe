import { GROUPES_DEPENSES, TYPES_ENTREES } from '../domaine/constantes.ts'
import type { Classement, Genre } from '../domaine/types.ts'
import type { Rubrique } from '../montants/note-de-depenses.ts'
import { cleDeLibelle } from './cle.ts'
import { MOTS_CLES, correspond } from './mots-cles.ts'

/**
 * Le dictionnaire appris : pour chaque rubrique, la clé d'un libellé et son classement.
 * Il est séparé par rubrique, car « Paris » dans les entrées est un gain, et dans les
 * dépenses une mise. Il vient des lignes de l'utilisateur et de ses corrections ; il ne va
 * jamais dans le dépôt.
 *
 * `auto` garde la dernière correction de chaque libellé, quelle que soit sa rubrique : elle
 * passe en premier quand on ne sait pas où la ligne a été tapée (bouton « Auto », hors bloc).
 */
export type Dictionnaire = { [R in Rubrique | 'auto']?: Record<string, Classement> }

export interface OptionsClassement {
  /** Le bloc où la ligne a été tapée, ou le bouton choisi (Dépense, Entrée, Épargne). */
  rubrique?: Rubrique | null
  /** Le groupe que suggère le bloc de la note (« Factures », « Help »…), s'il y en a un. */
  groupeDuBloc?: number | null
  dictionnaire?: Dictionnaire
}

/** Les genres possibles selon la rubrique. Un mouvement ne se trouve que dans les entrées. */
const GENRES_PERMIS: Record<Rubrique | 'auto', readonly Genre[]> = {
  entree: ['entree', 'mouvement'],
  depense: ['depense', 'epargne'],
  epargne: ['epargne'],
  auto: ['depense', 'entree', 'epargne'],
}

/** Quand rien ne correspond. */
const PAR_DEFAUT: Record<Rubrique | 'auto', Classement> = {
  entree: { genre: 'entree', groupe: 1 },
  depense: { genre: 'depense', groupe: 1 },
  epargne: { genre: 'epargne', groupe: 0 },
  auto: { genre: 'depense', groupe: 1 },
}

const ORDRE_SANS_RUBRIQUE: readonly Rubrique[] = ['depense', 'entree', 'epargne']

/**
 * Range une ligne, du plus sûr au moins sûr :
 * 1. le dictionnaire appris (ce que l'utilisateur a déjà rangé ou corrigé) ;
 * 2. le groupe que suggère le bloc de la note, sauf pour un mot d'épargne (un PEA reste de
 *    l'épargne, même noté dans « Investment ») ;
 * 3. les mots clés ;
 * 4. le classement par défaut de la rubrique (une dépense de la vie courante, sans autre indice).
 */
export function classer(libelle: string, options: OptionsClassement = {}): Classement {
  const { rubrique = null, groupeDuBloc = null, dictionnaire = {} } = options
  if (rubrique === 'epargne') return { genre: 'epargne', groupe: 0 }
  const cle = cleDeLibelle(libelle)
  const appris = rubrique
    ? dictionnaire[rubrique]?.[cle]
    : (dictionnaire.auto?.[cle] ??
      ORDRE_SANS_RUBRIQUE.map((r) => dictionnaire[r]?.[cle]).find(Boolean))
  if (appris) return { ...appris }
  const permis = GENRES_PERMIS[rubrique ?? 'auto']
  const regle = MOTS_CLES.find((r) => permis.includes(r.genre) && correspond(cle, r.mots))
  if (rubrique === 'depense' && groupeDuBloc !== null && regle?.genre !== 'epargne') {
    return { genre: 'depense', groupe: groupeDuBloc }
  }
  if (regle) return { genre: regle.genre, groupe: regle.groupe }
  return { ...PAR_DEFAUT[rubrique ?? 'auto'] }
}

/** Vérifie qu'un classement existe : un groupe de dépenses ou un type d'entrée connu. */
export function estClassementValide(c: Classement): boolean {
  if (!Number.isInteger(c.groupe)) return false
  if (c.genre === 'depense') return c.groupe >= 0 && c.groupe < GROUPES_DEPENSES.length
  if (c.genre === 'entree') return c.groupe >= 0 && c.groupe < TYPES_ENTREES.length
  return c.groupe === 0 && (c.genre === 'epargne' || c.genre === 'mouvement')
}

/** La rubrique où ranger un classement appris quand on ne sait pas où la ligne a été tapée. */
function rubriqueDe(c: Classement): Rubrique {
  if (c.genre === 'entree' || c.genre === 'mouvement') return 'entree'
  return c.genre === 'epargne' ? 'epargne' : 'depense'
}

/**
 * Le dictionnaire apprend : après une correction (« ce libellé va dans tel groupe »),
 * le même libellé sera rangé pareil la prochaine fois. Renvoie un nouveau dictionnaire.
 */
export function apprendre(
  dictionnaire: Dictionnaire,
  libelle: string,
  classement: Classement,
  rubrique: Rubrique | null = null,
): Dictionnaire {
  if (!estClassementValide(classement)) {
    throw new RangeError(`Classement inconnu : ${classement.genre} ${classement.groupe}`)
  }
  const cle = cleDeLibelle(libelle)
  if (!cle) return dictionnaire
  const r = rubrique ?? rubriqueDe(classement)
  return {
    ...dictionnaire,
    [r]: { ...dictionnaire[r], [cle]: { genre: classement.genre, groupe: classement.groupe } },
  }
}

export interface ExempleClasse {
  libelle: string
  rubrique: Rubrique | null
  classement: Classement
}

/**
 * Construit un dictionnaire à partir de lignes déjà classées (l'historique, un import) :
 * pour chaque libellé, le classement le plus fréquent ; à égalité, le plus récent.
 */
export function construireDictionnaire(exemples: readonly ExempleClasse[]): Dictionnaire {
  const comptes = new Map<string, Map<string, { n: number; dernier: number }>>()
  exemples.forEach((e, i) => {
    const cle = cleDeLibelle(e.libelle)
    if (!cle || !estClassementValide(e.classement)) return
    const ou = `${e.rubrique ?? rubriqueDe(e.classement)}|${cle}`
    const quoi = `${e.classement.genre}|${e.classement.groupe}`
    const parClassement = comptes.get(ou) ?? new Map()
    const c = parClassement.get(quoi) ?? { n: 0, dernier: -1 }
    parClassement.set(quoi, { n: c.n + 1, dernier: i })
    comptes.set(ou, parClassement)
  })
  const dictionnaire: Dictionnaire = {}
  for (const [ou, parClassement] of comptes) {
    const [rubrique, cle] = ou.split('|') as [Rubrique, string]
    const [quoi] = [...parClassement].sort(
      (a, b) => b[1].n - a[1].n || b[1].dernier - a[1].dernier,
    )[0]
    const [genre, groupe] = quoi.split('|')
    dictionnaire[rubrique] = {
      ...dictionnaire[rubrique],
      [cle]: { genre: genre as Genre, groupe: Number(groupe) },
    }
  }
  return dictionnaire
}
