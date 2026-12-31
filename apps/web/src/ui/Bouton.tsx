import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { Icone, type NomIcone } from './Icone.tsx'
import { classesBouton, type Taille, type Variante } from './classes-bouton.ts'
import { cx } from './cx.ts'

interface Commun {
  variante?: Variante
  taille?: Taille
  icone?: NomIcone
  children: ReactNode
}

export function Bouton({
  variante,
  taille,
  icone,
  children,
  className,
  type = 'button',
  ...reste
}: Commun & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={cx(classesBouton(variante, taille), className)} {...reste}>
      {icone && <Icone nom={icone} />}
      {children}
    </button>
  )
}

export function LienBouton({
  variante,
  taille,
  icone,
  children,
  className,
  ...reste
}: Commun & LinkProps) {
  return (
    <Link className={cx(classesBouton(variante, taille), className)} {...reste}>
      {icone && <Icone nom={icone} />}
      {children}
    </Link>
  )
}

const ROND =
  'zone-tactile inline-grid size-11 flex-none place-items-center rounded-full text-encre transition-colors duration-160 hover:bg-surface-2'

/** Bouton rond de 44 px, icône seule : l'étiquette est obligatoire, c'est ce que lit le lecteur d'écran. */
export function BoutonRond({
  icone,
  etiquette,
  className,
  type = 'button',
  ...reste
}: { icone: NomIcone; etiquette: string } & Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children'
>) {
  return (
    <button
      type={type}
      aria-label={etiquette}
      title={etiquette}
      className={cx(ROND, className)}
      {...reste}
    >
      <Icone nom={icone} className="size-[22px]" />
    </button>
  )
}

export function LienRond({
  icone,
  etiquette,
  className,
  ...reste
}: { icone: NomIcone; etiquette: string } & Omit<LinkProps, 'children'>) {
  return (
    <Link aria-label={etiquette} title={etiquette} className={cx(ROND, className)} {...reste}>
      <Icone nom={icone} className="size-[22px]" />
    </Link>
  )
}
