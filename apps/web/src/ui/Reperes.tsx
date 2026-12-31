import {
  ecartEnJours,
  formaterJour,
  libelleEcheance,
  progression,
  type Jour,
  type Note,
  type Statut,
} from '@memome/core'
import type { ReactNode } from 'react'
import { Icone, type NomIcone } from './Icone.tsx'
import { cx } from './cx.ts'

/** Rond de couleur d'une catégorie ou d'un groupe de dépenses. */
export function Pastille({ couleur, grande = false }: { couleur: string; grande?: boolean }) {
  return (
    <span
      className={cx('inline-block flex-none rounded-full', grande ? 'size-3.5' : 'size-2.5')}
      style={{ background: couleur }}
      aria-hidden="true"
    />
  )
}

export type TonPuce = 'neutre' | 'retard' | 'bientot' | 'fait'

const TONS_PUCE: Record<TonPuce, string> = {
  neutre: 'bg-surface-2 text-gris border-ligne',
  retard: 'bg-erreur-pale text-erreur border-transparent',
  bientot: 'bg-accent-pale text-accent-texte border-transparent',
  fait: 'bg-succes-pale text-succes border-transparent',
}

/** Petit repère arrondi : échéance, avancement des cases, catégorie. */
export function Puce({
  ton = 'neutre',
  icone,
  children,
  className,
}: {
  ton?: TonPuce
  icone?: NomIcone
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={cx(
        'inline-flex h-7 min-w-0 items-center gap-1.5 rounded-full border px-2.5 text-mini leading-none font-semibold whitespace-nowrap',
        TONS_PUCE[ton],
        className,
      )}
    >
      {icone && <Icone nom={icone} className="size-[15px]" />}
      {children}
    </span>
  )
}

/**
 * L'échéance d'une note : rouge avec une icône quand elle est passée, jaune dans les 7 jours,
 * neutre ensuite ou quand la note est faite. En version courte, « En retard · » est omis.
 */
export function PuceEcheance({
  echeance,
  aujourdhui,
  statut,
  court = false,
}: {
  echeance: Jour
  aujourdhui: Jour
  statut: Statut
  court?: boolean
}) {
  if (statut === 'fait') {
    return (
      <Puce icone="calendrier">
        <time dateTime={echeance}>{formaterJour(echeance, aujourdhui)}</time>
      </Puce>
    )
  }
  const jours = ecartEnJours(echeance, aujourdhui)
  const texte = libelleEcheance(echeance, aujourdhui, court)
  if (jours < 0) {
    return (
      <Puce ton="retard" icone="alerte">
        {court && <span className="sr-only">En retard · </span>}
        <time dateTime={echeance}>{texte}</time>
      </Puce>
    )
  }
  if (jours <= 7) {
    return (
      <Puce ton="bientot" icone="horloge">
        <time dateTime={echeance}>{texte}</time>
      </Puce>
    )
  }
  return (
    <Puce icone="calendrier">
      <time dateTime={echeance}>{texte}</time>
    </Puce>
  )
}

/** « 2 sur 5 » : les cases cochées d'une note ; en vert quand tout est coché. */
export function PuceCases({ note }: { note: Note }) {
  const p = progression(note)
  if (!p) return null
  return (
    <Puce ton={p.faites === p.total ? 'fait' : 'neutre'} icone="cases">
      {p.faites} sur {p.total}
      <span className="sr-only"> cases cochées</span>
    </Puce>
  )
}

const ETIQUETTES: Record<Statut | 'archive', { nom: string; icone: NomIcone; classes: string }> = {
  afaire: { nom: 'À faire', icone: 'cercle', classes: 'bg-info-pale text-info' },
  encours: { nom: 'En cours', icone: 'demi', classes: 'bg-accent-pale text-accent-texte' },
  fait: { nom: 'Fait', icone: 'ok', classes: 'bg-succes-pale text-succes' },
  archive: {
    nom: 'Archive',
    icone: 'boite',
    classes: 'bg-surface-2 text-gris ring-1 ring-ligne ring-inset',
  },
}

/** Le statut d'une note, en couleur et toujours avec son icône : À faire, En cours, Fait. */
export function Etiquette({ statut }: { statut: Statut | 'archive' }) {
  const e = ETIQUETTES[statut]
  return (
    <span
      className={cx(
        'inline-flex h-[26px] flex-none items-center gap-[5px] rounded-full px-[9px] text-[13px] leading-none font-semibold whitespace-nowrap',
        e.classes,
      )}
    >
      <Icone nom={e.icone} className="size-3.5" />
      {e.nom}
    </span>
  )
}

export const EtiquetteNote = ({ note }: { note: Note }) => (
  <Etiquette statut={note.archive ? 'archive' : note.statut} />
)
