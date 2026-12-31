import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ContexteToast } from './toast.ts'

/** Petit message en bas de l'écran (« Note supprimée »), lu par le lecteur d'écran, qui part seul. */
export function FournisseurToast({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('')
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined)

  const montrer = useCallback((m: string) => {
    setMessage(m)
    clearTimeout(minuteur.current)
    minuteur.current = setTimeout(() => setMessage(''), 2200)
  }, [])
  useEffect(() => () => clearTimeout(minuteur.current), [])

  return (
    <ContexteToast value={montrer}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(86px+env(safe-area-inset-bottom))] z-30 flex justify-center px-4 ordi:bottom-7"
      >
        {message && (
          <p className="rounded-full bg-encre px-[18px] py-3 text-[15px] leading-none font-semibold text-fond">
            {message}
          </p>
        )}
      </div>
    </ContexteToast>
  )
}
