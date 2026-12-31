import { cx } from './cx.ts'

export type Variante = 'principal' | 'argent' | 'secondaire' | 'texte' | 'danger'
export type Taille = 'normal' | 'petit'

const VARIANTES: Record<Variante, string> = {
  // Une seule action principale par écran, en jaune surligneur.
  principal: 'border-transparent bg-accent text-sur-accent hover:bg-accent-fonce',
  // Le bouton Dépense, à côté de l'action principale.
  argent: 'border-transparent bg-argent text-sur-argent hover:bg-argent-fonce',
  secondaire: 'bg-surface text-encre border-ligne-forte hover:border-encre',
  texte: 'border-transparent text-encre px-3! hover:bg-surface-2',
  danger: 'border-transparent bg-erreur text-sur-erreur',
}

const TAILLES: Record<Taille, string> = {
  normal: 'h-12 px-[22px] text-base',
  petit: 'h-10 px-4 text-[15px]',
}

/** Les classes d'un bouton à plat : à poser sur un <button> ou sur un lien. */
export function classesBouton(variante: Variante = 'principal', taille: Taille = 'normal') {
  return cx(
    'zone-tactile inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] font-semibold leading-none whitespace-nowrap',
    'transition-[background-color,border-color,transform] duration-160 ease-memome active:translate-y-px active:scale-[.98]',
    'disabled:opacity-50 disabled:active:transform-none',
    TAILLES[taille],
    VARIANTES[variante],
  )
}
