// Le dictionnaire de l'appareil : ce que les lignes déjà notées enseignent, plus les corrections.
//
// Les lignes suffisent à apprendre la plupart des libellés (le classement le plus fréquent
// gagne). Une correction, elle, est enregistrée à part (un MotAppris) et passe toujours devant :
// sans elle, dix anciennes lignes « Zizou » rangées en Vie courante l'emporteraient sur la ligne
// que l'utilisateur vient de ranger dans Famille & entraide.
import type { Moment } from '../domaine/dates.ts'
import type { Classement, CleMois, Instant, MotAppris } from '../domaine/types.ts'
import { construireDictionnaire, estClassementValide, type Dictionnaire } from './classer.ts'
import { cleDeLibelle } from './cle.ts'

/** Où une correction est apprise : les entrées et mouvements d'un côté, le reste de l'autre. */
export function rubriqueApprise(c: Classement): MotAppris['rubrique'] {
  return c.genre === 'entree' || c.genre === 'mouvement' ? 'entree' : 'depense'
}

export const idMotAppris = (rubrique: MotAppris['rubrique'], cle: string): string =>
  `${rubrique}:${cle}`

/**
 * Retient qu'un libellé se range ainsi. Renvoie null pour un libellé sans lettre ni chiffre,
 * qui n'a pas de clé.
 */
export function retenir(libelle: string, classement: Classement, quand: Moment): MotAppris | null {
  if (!estClassementValide(classement)) {
    throw new RangeError(`Classement inconnu : ${classement.genre} ${classement.groupe}`)
  }
  const cle = cleDeLibelle(libelle)
  if (!cle) return null
  const rubrique = rubriqueApprise(classement)
  return {
    id: idMotAppris(rubrique, cle),
    rubrique,
    cle,
    genre: classement.genre,
    groupe: classement.groupe,
    modifieLe: quand.instant,
    supprimeLe: null,
  }
}

/** Ce qu'il faut d'une ligne pour en apprendre le classement. */
type LigneApprise = Classement & {
  libelle: string
  mois: CleMois
  modifieLe: Instant
  supprimeLe: Instant | null
}

/**
 * Le dictionnaire qui range les lignes tapées : appris des lignes déjà notées (les plus récentes
 * départagent), puis les corrections, qui passent devant.
 */
export function dictionnaireDe(
  lignes: readonly LigneApprise[],
  appris: readonly MotAppris[],
): Dictionnaire {
  const exemples = lignes
    .filter((l) => !l.supprimeLe)
    .toSorted((a, b) => a.mois.localeCompare(b.mois) || a.modifieLe.localeCompare(b.modifieLe))
    .map((l) => ({
      libelle: l.libelle,
      rubrique: null,
      classement: { genre: l.genre, groupe: l.groupe },
    }))
  const dictionnaire = construireDictionnaire(exemples)
  const corrections = appris
    .filter((m) => !m.supprimeLe && estClassementValide(m))
    .toSorted((a, b) => a.modifieLe.localeCompare(b.modifieLe))
  // construireDictionnaire rend des objets neufs : on peut les compléter sur place.
  for (const m of corrections) {
    const c = { genre: m.genre, groupe: m.groupe }
    ;(dictionnaire[m.rubrique] ??= {})[m.cle] = c
    ;(dictionnaire.auto ??= {})[m.cle] = c
  }
  return dictionnaire
}
