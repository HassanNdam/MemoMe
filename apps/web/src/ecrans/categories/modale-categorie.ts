import { createContext, use } from 'react'

/** Ouvre la fenêtre d'une catégorie : son identifiant pour la modifier, null pour en créer une. */
export const ContexteModaleCategorie = createContext<(id: string | null) => void>(() => {})

export const useModaleCategorie = () => use(ContexteModaleCategorie)
