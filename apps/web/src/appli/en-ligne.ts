import { useSyncExternalStore } from 'react'

function sAbonner(f: () => void) {
  addEventListener('online', f)
  addEventListener('offline', f)
  return () => {
    removeEventListener('online', f)
    removeEventListener('offline', f)
  }
}

/** true tant que l'appareil a du réseau. Sans réseau, l'appli continue : tout reste sur l'appareil. */
export const useEnLigne = () =>
  useSyncExternalStore(
    sAbonner,
    () => navigator.onLine,
    () => true,
  )
