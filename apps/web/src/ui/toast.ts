import { createContext, use } from 'react'

/** Un bouton dans le message : « Annuler » après une suppression. */
export interface ActionToast {
  texte: string
  faire: () => void
}

export type MontrerToast = (message: string, action?: ActionToast) => void

export const ContexteToast = createContext<MontrerToast>(() => {})

/** Montre un petit message en bas de l'écran : useToast()('Note supprimée'). */
export const useToast = () => use(ContexteToast)
