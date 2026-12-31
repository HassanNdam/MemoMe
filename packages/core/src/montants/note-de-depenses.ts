// Lecture d'un texte entier, comme une note de dépenses de l'iPhone ou un mois collé d'un coup :
//
//   Janvier :
//   Entrée :
//   Salaire:1800€
//   T:1800€            ← total déjà calculé : ignoré, tout est recalculé
//   Dépenses :
//   Courses:170€
//   Cursor:            ← pas de montant : gardé dans « non comprises »
import { type LigneLue, lireLigne, nettoyer } from './lecture.ts'

/** Le bloc de la note où se trouve une ligne. Il oriente le classement. */
export type Rubrique = 'entree' | 'depense' | 'epargne'

export interface LigneDeNote extends LigneLue {
  /** Numéro de la ligne dans le texte, à partir de 1. */
  numero: number
  rubrique: Rubrique | null
  /** Le mois du dernier titre de mois rencontré (1 à 12), ou null. */
  mois: number | null
}

export interface LigneNonComprise {
  numero: number
  texte: string
}

export interface LectureDeNote {
  lignes: LigneDeNote[]
  /** Lignes gardées telles quelles : rien n'est perdu, on peut les corriger à la main. */
  nonComprises: LigneNonComprise[]
  /** Lignes de total (T:, sT:, Total…), recalculées au lieu d'être reprises. */
  totauxIgnores: LigneNonComprise[]
}

const MOIS: Record<string, number> = {
  janvier: 1,
  january: 1,
  fevrier: 2,
  february: 2,
  mars: 3,
  march: 3,
  avril: 4,
  april: 4,
  mai: 5,
  may: 5,
  juin: 6,
  june: 6,
  juillet: 7,
  july: 7,
  aout: 8,
  august: 8,
  septembre: 9,
  september: 9,
  octobre: 10,
  october: 10,
  novembre: 11,
  november: 11,
  decembre: 12,
  december: 12,
}

const RUBRIQUES: [RegExp, Rubrique][] = [
  [/^(entrees?|enrees?|revenus?)$/, 'entree'],
  [/^(savings?|epargnes?)$/, 'epargne'],
  [
    /^(depenses?|factures?|help|aides?|investments?|investissements?)(\s+[a-z ()]+)?(\s+\d{4})?$/,
    'depense',
  ],
]

/** Sans accents, en minuscules, sans deux-points ni parenthèses autour. */
function entete(texte: string): string {
  return nettoyer(texte)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s*:\s*$/, '')
    .replace(/^\((.*)\)$/, '$1')
    .trim()
}

function lireTitreDeMois(texte: string): number | null {
  const m = /^([a-z]+)(?:\s+\d{4})?$/.exec(entete(texte))
  return m ? (MOIS[m[1]] ?? null) : null
}

function lireRubrique(texte: string): Rubrique | null {
  const t = entete(texte)
  for (const [motif, rubrique] of RUBRIQUES) if (motif.test(t)) return rubrique
  return null
}

const estSeparateur = (texte: string) => /^[-—–_=.*\s]*$/.test(nettoyer(texte))
const estTotal = (texte: string) => /^(s?t|totaux?|total)\s*:/i.test(nettoyer(texte))

export function lireNoteDeDepenses(texte: string): LectureDeNote {
  const lecture: LectureDeNote = { lignes: [], nonComprises: [], totauxIgnores: [] }
  let rubrique: Rubrique | null = null
  let mois: number | null = null
  texte.split(/\r?\n/).forEach((brut, i) => {
    const numero = i + 1
    if (estSeparateur(brut)) return
    if (estTotal(brut)) {
      lecture.totauxIgnores.push({ numero, texte: nettoyer(brut) })
      return
    }
    // Titres et rubriques d'abord : « Dépenses 2026 » n'est pas une dépense de 2 026 €
    const titre = lireTitreDeMois(brut)
    if (titre) {
      mois = titre
      rubrique = null
      return
    }
    const r = lireRubrique(brut)
    if (r) {
      rubrique = r
      return
    }
    const ligne = lireLigne(brut)
    if (ligne) {
      lecture.lignes.push({ ...ligne, numero, rubrique, mois })
      return
    }
    lecture.nonComprises.push({ numero, texte: nettoyer(brut) })
  })
  return lecture
}
