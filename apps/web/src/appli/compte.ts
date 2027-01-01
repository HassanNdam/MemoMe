import { createContext, use, useSyncExternalStore } from 'react'
import type { Api } from './synchro/api.ts'
import type { Session } from './synchro/session.ts'
import type { EtatSynchro, Synchro } from './synchro/synchro.ts'

/** Le compte de l'appareil : sa session, la synchronisation et de quoi se connecter. */
export interface Compte {
  session: Session | null
  /**
   * L'appli demande la connexion (ADR-0006) : les vraies données de l'appareil, sans session.
   * Les données d'exemple et les tests restent ouverts.
   */
  verrouillee: boolean
  api: Api
  /** null pour les données d'exemple et les tests : rien ne part au serveur. */
  synchro: Synchro | null
  connecter(session: Session): void
  /** Envoie ce qui attend, ferme la session sur le serveur et verrouille l'appli. */
  deconnecter(): Promise<void>
}

export const ContexteCompte = createContext<Compte | null>(null)

export function useCompte(): Compte {
  const c = use(ContexteCompte)
  if (!c) throw new Error('useCompte doit être appelé sous <FournisseurDonnees>')
  return c
}

const SANS_SYNCHRO: EtatSynchro = { phase: 'local', enAttente: 0, derniere: null }
const rien = () => () => {}

/** Où en est la synchronisation, mis à jour en direct. */
export function useEtatSynchro(): EtatSynchro {
  const { synchro } = useCompte()
  return useSyncExternalStore(
    synchro?.abonner ?? rien,
    synchro?.lire ?? (() => SANS_SYNCHRO),
    () => SANS_SYNCHRO,
  )
}
