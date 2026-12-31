import { useEffect, useId, useRef, type ReactNode } from 'react'

/**
 * Fenêtre par-dessus l'écran, sur un <dialog> natif : le focus y reste enfermé, Échap la ferme,
 * et le focus revient où il était à la fermeture.
 */
export function Modale({
  titre,
  ouverte,
  onFermer,
  children,
  actions,
}: {
  titre: string
  ouverte: boolean
  onFermer: () => void
  children?: ReactNode
  actions: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (ouverte && !d.open) {
      if (typeof d.showModal === 'function') d.showModal()
      else d.setAttribute('open', '')
    }
    if (!ouverte && d.open) {
      if (typeof d.close === 'function') d.close()
      else d.removeAttribute('open')
    }
  }, [ouverte])

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onFermer()
      }}
      onClick={(e) => {
        // Un clic sur le voile (hors de la boîte) ferme.
        if (e.target === e.currentTarget) onFermer()
      }}
      className="m-auto w-[calc(100%-40px)] max-w-[420px] rounded-grand bg-surface p-0 text-encre backdrop:bg-voile"
    >
      {ouverte && (
        <div className="grid gap-3.5 p-[22px]">
          <h2 id={id} className="text-xl leading-tight font-bold">
            {titre}
          </h2>
          {children}
          <div className="flex flex-wrap justify-end gap-2">{actions}</div>
        </div>
      )}
    </dialog>
  )
}
