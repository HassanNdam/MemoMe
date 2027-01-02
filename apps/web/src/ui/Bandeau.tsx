import type { ReactNode } from 'react'
import { Icone, type NomIcone } from './Icone.tsx'
import { cx } from './cx.ts'

/**
 * Un état en aplat, sans bord : la couleur porte le sens (vert tout va bien, rouge il faut agir,
 * neutre en attente), toujours avec son icône. Les actions qui s'y rapportent sont dedans.
 */
export function Bandeau({
  ton,
  icone,
  titre,
  children,
  actions,
}: {
  ton: 'vert' | 'rouge' | 'neutre'
  icone: NomIcone
  titre: ReactNode
  children?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div
      className={cx(
        'grid gap-3 rounded-[18px] px-[18px] py-4',
        { vert: 'bg-succes-pale', rouge: 'bg-erreur-pale', neutre: 'bg-surface-2' }[ton],
      )}
    >
      <div className="flex items-start gap-2.5">
        <Icone
          nom={icone}
          className={cx(
            'mt-0.5 size-[22px] flex-none',
            { vert: 'text-succes', rouge: 'text-erreur', neutre: 'text-gris' }[ton],
          )}
        />
        <div className="grid min-w-0 gap-1">
          <p className="text-rang font-semibold">{titre}</p>
          {children && <div className="text-base text-gris">{children}</div>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 pl-8">{actions}</div>}
    </div>
  )
}
