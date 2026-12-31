import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router'
import { Icone, type NomIcone } from './Icone.tsx'
import { cx } from './cx.ts'

const part = (valeur: number, total: number) =>
  total > 0 ? Math.max(0, Math.min(100, (100 * valeur) / total)) : 0

/** Barre d'avancement à bord fin (budget de l'année, objectifs). Rouge quand on dépasse. */
export function Barre({
  valeur,
  total,
  couleur,
  libelle,
}: {
  valeur: number
  total: number
  couleur?: string
  libelle?: string
}) {
  const depasse = valeur > total && total > 0
  return (
    <div
      className="h-2 overflow-hidden rounded-full border border-ligne bg-surface-2"
      role={libelle ? 'img' : undefined}
      aria-label={libelle}
      aria-hidden={libelle ? undefined : true}
    >
      <i
        className={cx('block h-full rounded-full', depasse ? 'bg-erreur' : !couleur && 'bg-accent')}
        style={{ width: `${part(valeur, total)}%`, background: depasse ? undefined : couleur }}
      />
    </div>
  )
}

export type TonJauge = 'accent' | 'erreur' | 'succes' | 'info' | string

/** Jauge sans bord sur un fond teinté de sa propre couleur (tableau de bord). */
export function Jauge({
  valeur,
  total,
  ton = 'accent',
}: {
  valeur: number
  total: number
  ton?: TonJauge
}) {
  const couleur = ['accent', 'erreur', 'succes', 'info'].includes(ton) ? `var(--${ton})` : ton
  return (
    <div
      className="h-2 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--c)_22%,transparent)]"
      style={{ '--c': couleur } as CSSProperties}
      aria-hidden="true"
    >
      <i
        className="block h-full rounded-full bg-(--c)"
        style={{ width: `${part(valeur, total)}%` }}
      />
    </div>
  )
}

/** Barre faite de segments, chacun proportionnel à son nombre (À faire, En cours, Fait). */
export function BarreSegmentee({
  segments,
  libelle,
}: {
  segments: { valeur: number; classe: string }[]
  libelle: string
}) {
  return (
    <div className="flex h-2 gap-0.5" role="img" aria-label={libelle}>
      {segments
        .filter((s) => s.valeur > 0)
        .map((s, i) => (
          <i
            key={i}
            className={cx('block h-full min-w-2 rounded-full', s.classe)}
            style={{ flex: s.valeur }}
          />
        ))}
    </div>
  )
}

/** Chiffre clé d'un écran (Entrées, Dépenses, Épargne, Reste). */
export function Chiffre({
  libelle,
  valeur,
  negatif = false,
}: {
  libelle: string
  valeur: string
  negatif?: boolean
}) {
  return (
    <div className="grid gap-0.5 rounded-grand border border-ligne bg-surface px-4 py-3.5">
      <span className="text-petit text-gris">{libelle}</span>
      <b
        className={cx(
          'flex items-center gap-1.5 font-titre text-[1.45rem] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums',
          negatif && 'text-erreur',
        )}
      >
        {negatif && <Icone nom="alerte" className="size-[18px]" />}
        {valeur}
      </b>
    </div>
  )
}

export const GrilleChiffres = ({ children }: { children: ReactNode }) => (
  <div className="grid grid-cols-2 gap-2.5 tablette:grid-cols-4">{children}</div>
)

export type TonKpi = 'neutre' | 'rouge' | 'vert' | 'bleu'

const FONDS_KPI: Record<TonKpi, string> = {
  neutre: 'bg-surface',
  rouge: 'bg-erreur-pale',
  vert: 'bg-succes-pale',
  bleu: 'bg-info-pale',
}

/**
 * Indicateur du tableau de bord : un aplat dont la couleur porte le sens
 * (rouge = dépassement ou retard, vert = tout va bien, bleu = objectifs), un gros chiffre, un lien.
 */
export function Kpi({
  libelle,
  valeur,
  ton = 'neutre',
  vers,
  children,
}: {
  libelle: string
  valeur: string
  ton?: TonKpi
  vers: string
  children?: ReactNode
}) {
  return (
    <Link
      to={vers}
      className={cx(
        'grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2 rounded-[18px] px-[18px] py-4 transition-shadow duration-160 hover:shadow-[inset_0_0_0_1.5px_var(--ligne-forte)]',
        FONDS_KPI[ton],
      )}
    >
      <span className="text-petit font-medium text-gris">{libelle}</span>
      <b className="font-titre text-[2.05rem] leading-[1.05] font-[750] tracking-[-0.02em] tabular-nums">
        {valeur}
      </b>
      {children}
    </Link>
  )
}

/** Petite phrase sous un indicateur ; rouge ou verte, elle porte toujours son icône. */
export function NoteKpi({
  ton = 'neutre',
  icone,
  children,
}: {
  ton?: 'neutre' | 'negatif' | 'positif' | 'info'
  icone?: NomIcone
  children: ReactNode
}) {
  return (
    <small
      className={cx(
        'flex min-w-0 items-start gap-[5px] text-mini',
        { neutre: 'text-gris', negatif: 'text-erreur', positif: 'text-succes', info: 'text-info' }[
          ton
        ],
      )}
    >
      {icone && <Icone nom={icone} className="mt-px size-[15px]" />}
      <span className="min-w-0">{children}</span>
    </small>
  )
}
