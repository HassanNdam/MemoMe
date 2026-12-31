import { useSyncExternalStore } from 'react'

const REQUETE = '(min-width: 56.25rem)' // 900 px : le seuil du menu latéral

function sAbonner(f: () => void) {
  if (typeof matchMedia !== 'function') return () => {}
  const mq = matchMedia(REQUETE)
  mq.addEventListener('change', f)
  return () => mq.removeEventListener('change', f)
}

/** true sur un écran d'ordinateur (900 px et plus) : la note s'ouvre alors à côté de la liste. */
export const useOrdi = () =>
  useSyncExternalStore(
    sAbonner,
    () => typeof matchMedia === 'function' && matchMedia(REQUETE).matches,
    () => false,
  )
