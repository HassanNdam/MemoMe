import { useCallback, useEffect, useState } from 'react'
import { useCompte } from './compte.ts'
import { useDonnees } from './donnees.ts'
import { useEnLigne } from './en-ligne.ts'
import { HorsLigne } from './synchro/api.ts'

export interface DuServeur<T> {
  valeur: T | null
  erreur: string | null
  /** Exemples inventés (?demo) : rien ne part au serveur. */
  demo: boolean
  recharger: () => void
  remplacer: (v: T) => void
}

/**
 * Ce que seul le serveur sait (les sauvegardes, les rappels) : lu à l'ouverture de l'écran et au
 * retour du réseau. Avec ?demo, les exemples donnés, sans appel.
 */
export function useDuServeur<T>(chemin: string, exemple: () => T): DuServeur<T> {
  const { api, session } = useCompte()
  const { demo } = useDonnees()
  const connecte = session !== null
  const enLigne = useEnLigne()
  const [valeur, setValeur] = useState<T | null>(() => (demo ? exemple() : null))
  const [erreur, setErreur] = useState<string | null>(null)
  const [tour, setTour] = useState(0)

  useEffect(() => {
    if (demo || !enLigne || !connecte) return
    let actif = true
    api.appeler<T>('GET', chemin).then(
      (v) => {
        if (!actif) return
        setValeur(v)
        setErreur(null)
      },
      (e: unknown) => {
        if (!actif) return
        setErreur(
          e instanceof HorsLigne
            ? 'Le serveur ne répond pas.'
            : e instanceof Error
              ? e.message
              : 'Erreur',
        )
      },
    )
    return () => {
      actif = false
    }
  }, [api, chemin, demo, enLigne, connecte, tour])

  const recharger = useCallback(() => setTour((t) => t + 1), [])
  return {
    valeur,
    erreur: demo
      ? null
      : !connecte
        ? 'Connecte-toi pour voir cet écran : il vient de ton serveur.'
        : !enLigne
          ? 'Il faut du réseau pour voir cet écran.'
          : erreur,
    demo,
    recharger,
    remplacer: setValeur,
  }
}
