import { createContext, use } from 'react'

export const ContexteToast = createContext<(message: string) => void>(() => {})

/** Montre un petit message en bas de l'écran : useToast()('Note supprimée'). */
export const useToast = () => use(ContexteToast)
