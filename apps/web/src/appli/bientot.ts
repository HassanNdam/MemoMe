import { useCallback } from 'react'
import { useToast } from '../ui/toast.ts'

/**
 * Sprint 2 : les écrans existent, les actions qui enregistrent arrivent avec le stockage.
 * Ce message le dit, au lieu d'un bouton qui ne fait rien. À retirer au fil des sprints 3 à 6.
 */
export function useBientot() {
  const toast = useToast()
  return useCallback(
    (action: string, sprint: number) => toast(`${action} : au sprint ${sprint}`),
    [toast],
  )
}
