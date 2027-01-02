import { Children, type HTMLAttributes, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Icone } from './Icone.tsx'
import { cx } from './cx.ts'

/** Carte blanche à bord fin, coins de 16 px. */
export function Carte({ className, ...reste }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx('rounded-grand border border-ligne bg-surface p-[18px]', className)}
      {...reste}
    />
  )
}

/** Liste de rangées dans un même cadre, séparées par un trait. */
export function Groupe({
  className,
  liste = false,
  children,
}: {
  className?: string
  /** true : rendu en <ul>, chaque enfant dans un <li> (pour les listes de notes). */
  liste?: boolean
  children: ReactNode
}) {
  const classes = cx(
    'overflow-hidden rounded-grand border border-ligne bg-surface [&>*+*]:border-t [&>*+*]:border-ligne',
    className,
  )
  if (!liste) return <div className={classes}>{children}</div>
  return (
    <ul className={classes}>
      {Children.toArray(children).map((enfant, i) => (
        <li key={i}>{enfant}</li>
      ))}
    </ul>
  )
}

interface ProprietesRang {
  titre: ReactNode
  detail?: ReactNode
  /** À gauche : pastille, icône d'état. */
  debut?: ReactNode
  /** À droite : nombre, étiquette, puce. */
  fin?: ReactNode
  chevron?: boolean
  choisi?: boolean
  /** Le détail peut passer à la ligne (texte d'explication) au lieu d'être coupé. */
  detailLibre?: boolean
  vers?: string
  onClick?: () => void
  className?: string
  /** Prend toute la ligne sous le contenu (barre d'avancement). */
  dessous?: ReactNode
}

/** Une rangée de 56 px au moins : lien, bouton ou simple ligne selon ce qu'on lui donne. */
export function Rang({
  titre,
  detail,
  debut,
  fin,
  chevron,
  choisi,
  detailLibre,
  vers,
  onClick,
  className,
  dessous,
}: ProprietesRang) {
  const interactif = vers !== undefined || onClick !== undefined
  const classes = cx(
    'flex w-full min-h-14 items-center gap-3 px-4 py-2.5 text-left',
    dessous != null && dessous !== false && 'flex-wrap',
    choisi ? 'bg-accent-pale' : 'bg-surface',
    interactif && !choisi && 'hover:bg-surface-2',
    className,
  )
  const contenu = (
    <>
      {debut}
      <span className="min-w-0 flex-1">
        <strong className="block truncate text-rang font-semibold">{titre}</strong>
        {detail && (
          <small className={cx('block text-petit text-gris', !detailLibre && 'truncate')}>
            {detail}
          </small>
        )}
      </span>
      {fin}
      {chevron && <Icone nom="droite" className="size-[18px] text-gris" />}
      {dessous && <span className="basis-full">{dessous}</span>}
    </>
  )
  if (vers !== undefined) {
    return (
      <Link to={vers} className={classes} aria-current={choisi ? 'true' : undefined}>
        {contenu}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button type="button" className={classes} onClick={onClick}>
        {contenu}
      </button>
    )
  }
  return <div className={classes}>{contenu}</div>
}

/** Nombre gris à droite d'une rangée. */
export const Nombre = ({ children }: { children: ReactNode }) => (
  <span className="text-base text-gris tabular-nums">{children}</span>
)

/** Ce qu'on montre quand il n'y a rien : une phrase qui dit quoi faire. */
export function Vide({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx('p-[18px] text-center text-base text-gris', className)}>{children}</p>
}

/** Titre d'une section, avec un lien ou un nombre à droite. */
export function SectionTitre({
  titre,
  id,
  lien,
  droite,
}: {
  titre: ReactNode
  id?: string
  lien?: { vers: string; texte: string } | { onClick: () => void; texte: string }
  droite?: ReactNode
}) {
  return (
    <div className="mb-2.5 flex items-baseline justify-between gap-3">
      <h2 id={id} className="text-xl leading-tight font-bold">
        {titre}
      </h2>
      {lien &&
        ('vers' in lien ? (
          <Link
            to={lien.vers}
            className="zone-tactile text-[15px] font-semibold whitespace-nowrap text-accent-texte"
          >
            {lien.texte}
          </Link>
        ) : (
          <button
            type="button"
            onClick={lien.onClick}
            className="zone-tactile text-[15px] font-semibold whitespace-nowrap text-accent-texte"
          >
            {lien.texte}
          </button>
        ))}
      {droite && <span className="text-base text-gris tabular-nums">{droite}</span>}
    </div>
  )
}

/** Une section titrée : le titre la nomme pour le lecteur d'écran. */
export function Section({
  titre,
  lien,
  droite,
  children,
  className,
}: {
  titre: string
  lien?: Parameters<typeof SectionTitre>[0]['lien']
  droite?: ReactNode
  children: ReactNode
  className?: string
}) {
  const id = `s-${titre
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}`
  return (
    <section aria-labelledby={id} className={cx('min-w-0', className)}>
      <SectionTitre titre={titre} id={id} lien={lien} droite={droite} />
      {children}
    </section>
  )
}

/** En-tête d'un écran : titre de 28 à 37 px, actions à droite qui passent dessous si la place manque. */
export function TitreEcran({
  titre,
  avant,
  sousTitre,
  actions,
  champ,
}: {
  titre: ReactNode
  avant?: ReactNode
  sousTitre?: ReactNode
  actions?: ReactNode
  /**
   * Un champ qui tient lieu de titre (le nom d'une catégorie, modifiable au clic) : le titre reste
   * pour le lecteur d'écran et l'onglet, le champ se montre à sa place.
   */
  champ?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* React place ce <title> dans <head> : l’onglet et le lecteur d’écran disent quel écran est ouvert. */}
      {typeof titre === 'string' && <title>{`${titre} · MemoMe`}</title>}
      {avant}
      <div className="min-w-0 flex-[1_1_11ch]">
        <h1
          className={
            champ ? 'sr-only' : 'text-[clamp(1.75rem,4.4vw,2.3rem)] leading-[1.1] font-bold'
          }
        >
          {titre}
        </h1>
        {champ}
        {sousTitre && <p className="mt-1 text-base text-gris">{sousTitre}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** Phrase d'explication sous le titre d'un écran. */
export const Explication = ({ children }: { children: ReactNode }) => (
  <p className="-mt-3.5 text-base text-gris">{children}</p>
)
