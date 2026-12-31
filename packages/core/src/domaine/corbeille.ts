import { DUREE_CORBEILLE_JOURS } from './constantes.ts'
import type { Moment } from './dates.ts'
import type { Element, Instant } from './types.ts'

/**
 * La suppression est une corbeille : l'élément garde sa place avec une date de suppression,
 * pour que la synchronisation la propage aux autres appareils (ADR-0005).
 */
export function mettreALaCorbeille<T extends Element>(element: T, quand: Moment): T {
  if (element.supprimeLe) return element
  return { ...element, supprimeLe: quand.instant, modifieLe: quand.instant }
}

export function restaurer<T extends Element>(element: T, quand: Moment): T {
  if (!element.supprimeLe) return element
  return { ...element, supprimeLe: null, modifieLe: quand.instant }
}

export const estALaCorbeille = (element: Element): boolean => element.supprimeLe !== null

/** Vrai quand l'élément est à la corbeille depuis plus de 30 jours : on peut l'effacer pour de bon. */
export function estAPurger(element: Element, maintenant: Instant): boolean {
  if (!element.supprimeLe) return false
  const ecart = Date.parse(maintenant) - Date.parse(element.supprimeLe)
  return ecart > DUREE_CORBEILLE_JOURS * 86_400_000
}
