// L'écran d'un mois : on y tape une ligne (« Courses:45 »), ou on y colle un mois entier tel
// qu'il est écrit dans les notes du téléphone, avec ses blocs Entrée, Dépenses, Factures…
import { classer, type Dictionnaire } from '../classement/classer.ts'
import { cleMois } from '../domaine/dates.ts'
import type { Classement, CleMois } from '../domaine/types.ts'
import { lireNoteDeDepenses, type Rubrique } from '../montants/note-de-depenses.ts'

export interface LigneSaisie {
  mois: CleMois
  libelle: string
  valeur: string
  classement: Classement
}

export interface SaisieDuMois {
  lignes: LigneSaisie[]
  /** Les lignes ni lues ni ignorables, telles que tapées : on les rend au champ pour les corriger. */
  nonComprises: string[]
  /** Les libellés sans montant (« Cursor: ») : des places laissées vides dans les notes. */
  sansMontant: string[]
  /** Les lignes de total (T:, sT:, Total) : tout est recalculé. */
  totauxIgnores: number
}

export interface OptionsSaisie {
  /** Le mois de l'écran. Un titre de mois dans le texte (« Février : ») l'emporte, même année. */
  mois: CleMois
  /** Le bouton choisi (Dépense, Entrée, Épargne), pour les lignes tapées hors de tout bloc. */
  rubrique?: Rubrique | null
  dictionnaire?: Dictionnaire
}

/**
 * Lit ce qui est tapé ou collé dans l'écran d'un mois et range chaque ligne. Le bloc de la
 * note (« Entrée : », « Factures : ») passe devant le bouton choisi : un mois collé d'un coup
 * garde ses entrées et ses dépenses à leur place.
 */
export function lireSaisieDuMois(texte: string, options: OptionsSaisie): SaisieDuMois {
  const { mois, rubrique = null, dictionnaire = {} } = options
  const annee = Number(mois.slice(0, 4))
  const lecture = lireNoteDeDepenses(texte)
  return {
    lignes: lecture.lignes.map((l) => ({
      mois: l.mois === null ? mois : cleMois(annee, l.mois),
      libelle: l.libelle,
      valeur: l.valeur,
      classement: classer(l.libelle, {
        rubrique: l.rubrique ?? rubrique,
        groupeDuBloc: l.groupeDuBloc,
        dictionnaire,
      }),
    })),
    nonComprises: lecture.nonComprises.map((l) => l.texte),
    sansMontant: lecture.sansMontant.map((l) => l.texte),
    totauxIgnores: lecture.totauxIgnores.length,
  }
}
