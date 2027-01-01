// La fusion de la synchronisation (ADR-0005, ADR-0006).
// Chaque élément (note, catégorie, budget, ligne) porte un identifiant créé sur l'appareil et la
// date de sa dernière modification. Quand l'appareil et le serveur ont chacun une version :
//   - la plus récente gagne ;
//   - à égalité, le serveur gagne : l'API (en PHP) applique la même règle, tout le monde converge ;
//   - une suppression est une version comme une autre (date de suppression), elle se propage.
// Le même identifiant ne donne jamais deux éléments : rejouer une synchro ou un import ne double rien.
import { estAPurger } from '../domaine/corbeille.ts'
import type { Element, Instant } from '../domaine/types.ts'

export interface ResultatFusion<T extends Element> {
  /** L'état fusionné : un élément par identifiant. */
  elements: T[]
  /** Les versions de l'appareil que le serveur n'a pas, ou qu'il a en plus ancien : à envoyer. */
  aEnvoyer: T[]
  /** Les versions du serveur que l'appareil n'a pas, ou qu'il a en plus ancien : à enregistrer. */
  aEnregistrer: T[]
}

/** Une date illisible compte comme la plus ancienne : elle ne gagne jamais. */
function enMs(instant: Instant): number {
  const ms = Date.parse(instant)
  return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms
}

/** Le même contenu, quel que soit l'ordre des champs. */
export function memeContenu(a: unknown, b: unknown): boolean {
  return JSON.stringify(trier(a)) === JSON.stringify(trier(b))
}

function trier(valeur: unknown): unknown {
  if (Array.isArray(valeur)) return valeur.map(trier)
  if (valeur && typeof valeur === 'object') {
    return Object.fromEntries(
      Object.entries(valeur)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, v]) => [k, trier(v)]),
    )
  }
  return valeur
}

/** Laquelle des deux versions garder. À égalité, la seconde (celle du serveur). */
export function versionGagnante<T extends Element>(appareil: T, serveur: T): T {
  return enMs(appareil.modifieLe) > enMs(serveur.modifieLe) ? appareil : serveur
}

/** Un seul élément par identifiant : la version la plus récente (à égalité, la dernière vue). */
export function dedoublonner<T extends Element>(elements: readonly T[]): T[] {
  const parId = new Map<string, T>()
  for (const e of elements) {
    const deja = parId.get(e.id)
    parId.set(e.id, deja ? versionGagnante(deja, e) : e)
  }
  return [...parId.values()]
}

export function fusionner<T extends Element>(
  appareil: readonly T[],
  serveur: readonly T[],
): ResultatFusion<T> {
  const locaux = dedoublonner(appareil)
  const distants = new Map(dedoublonner(serveur).map((e) => [e.id, e]))
  const resultat: ResultatFusion<T> = { elements: [], aEnvoyer: [], aEnregistrer: [] }

  for (const local of locaux) {
    const distant = distants.get(local.id)
    distants.delete(local.id)
    if (!distant) {
      resultat.elements.push(local)
      resultat.aEnvoyer.push(local)
      continue
    }
    const gagnant = versionGagnante(local, distant)
    resultat.elements.push(gagnant)
    if (memeContenu(local, distant)) continue
    if (gagnant === local) resultat.aEnvoyer.push(local)
    else resultat.aEnregistrer.push(distant)
  }
  for (const distant of distants.values()) {
    resultat.elements.push(distant)
    resultat.aEnregistrer.push(distant)
  }
  return resultat
}

/** Les éléments modifiés (ou supprimés) après un instant : ce qu'une synchro doit transmettre. */
export function modifiesDepuis<T extends Element>(
  elements: readonly T[],
  depuis: Instant | null,
): T[] {
  if (!depuis) return [...elements]
  const limite = enMs(depuis)
  return elements.filter((e) => enMs(e.modifieLe) > limite)
}

/** Retire les éléments à la corbeille depuis plus de 30 jours. */
export function purgerCorbeille<T extends Element>(
  elements: readonly T[],
  maintenant: Instant,
): T[] {
  return elements.filter((e) => !estAPurger(e, maintenant))
}

/**
 * Ce qu'un import apporte de neuf : les éléments que l'appareil n'a pas, ou qu'il a en plus
 * ancien. À égalité, l'appareil garde le sien : rejouer le même import ne change rien.
 */
export function plusRecents<T extends Element>(
  existants: readonly T[],
  importes: readonly T[],
): T[] {
  const parId = new Map(existants.map((e) => [e.id, e]))
  return dedoublonner(importes).filter((x) => {
    const deja = parId.get(x.id)
    return !deja || enMs(x.modifieLe) > enMs(deja.modifieLe)
  })
}
