import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ContexteToast, type ActionToast } from './toast.ts'

/**
 * Petit message en bas de l'écran (« Note supprimée »), lu par le lecteur d'écran, qui part seul.
 * Avec un bouton (« Annuler »), il reste plus longtemps, et tant que la souris ou le focus y sont.
 */
export function FournisseurToast({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; action?: ActionToast } | null>(null)
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined)
  const duree = useRef(2200)

  const lancer = useCallback(() => {
    clearTimeout(minuteur.current)
    minuteur.current = setTimeout(() => setToast(null), duree.current)
  }, [])
  const arreter = () => clearTimeout(minuteur.current)
  const montrer = useCallback(
    (message: string, action?: ActionToast) => {
      setToast({ message, action })
      duree.current = action ? 6000 : 2200
      lancer()
    },
    [lancer],
  )
  useEffect(() => arreter, [])

  return (
    <ContexteToast value={montrer}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(86px+env(safe-area-inset-bottom))] z-30 flex justify-center px-4 ordi:bottom-7"
      >
        {toast && (
          <p
            className="pointer-events-auto flex items-center gap-2 rounded-full bg-encre py-1.5 pr-1.5 pl-[18px] text-[15px] leading-none font-semibold text-fond"
            onPointerEnter={arreter}
            onPointerLeave={lancer}
            onFocus={arreter}
            onBlur={lancer}
          >
            <span className={toast.action ? 'py-1.5' : 'py-1.5 pr-3'}>{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="zone-tactile h-9 rounded-full bg-accent px-4 text-sur-accent hover:bg-accent-fonce"
                onClick={() => {
                  toast.action?.faire()
                  arreter()
                  setToast(null)
                }}
              >
                {toast.action.texte}
              </button>
            )}
          </p>
        )}
      </div>
    </ContexteToast>
  )
}
