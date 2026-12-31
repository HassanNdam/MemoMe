import type { ReactNode } from 'react'
import { useEnLigne } from '../appli/en-ligne.ts'
import { Icone } from '../ui/Icone.tsx'
import { LienEvitement } from './LienEvitement.tsx'

/**
 * Écran plein, sans menu (une note, l'import, la connexion) : en-tête collé en haut,
 * colonne de 760 px au plus, bouton principal collé en bas, sur toute la largeur sur mobile.
 */
export function Focus({
  entete,
  pied,
  children,
}: {
  entete: ReactNode
  pied?: ReactNode
  children: ReactNode
}) {
  const enLigne = useEnLigne()
  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <LienEvitement />
      <header className="sticky top-0 z-10 flex items-center gap-1.5 border-b border-ligne bg-surface px-2.5 pt-[max(10px,env(safe-area-inset-top))] pb-1.5">
        {entete}
        {!enLigne && (
          <span role="status" className="inline-flex items-center gap-1.5 px-2 text-mini text-gris">
            <Icone nom="horsLigne" className="size-4" />
            Hors connexion
          </span>
        )}
      </header>
      <main id="contenu" tabIndex={-1} className="flex-1 outline-none">
        <div className="mx-auto grid max-w-[760px] content-start gap-[18px] px-[18px] pt-4 pb-8 ordi:pt-8">
          {children}
        </div>
      </main>
      {pied && (
        <footer className="sticky bottom-0 border-t border-ligne bg-surface px-[18px] pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-[760px] gap-3 *:flex-1 ordi:justify-end ordi:*:min-w-[220px] ordi:*:flex-none">
            {pied}
          </div>
        </footer>
      )}
    </div>
  )
}
