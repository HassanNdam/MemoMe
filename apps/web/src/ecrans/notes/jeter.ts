import { useCallback } from 'react'
import { useActions } from '../../appli/donnees.ts'
import { useToast } from '../../ui/toast.ts'

/**
 * Met une note à la corbeille et propose de revenir en arrière. Une note restée vide
 * (brouillon) est simplement oubliée, sans message.
 */
export function useJeterNote() {
  const actions = useActions()
  const toast = useToast()
  return useCallback(
    (id: string) => {
      if (!actions.jeterNote(id)) return
      toast('Note mise à la corbeille', {
        texte: 'Annuler',
        faire: () => actions.restaurerNote(id),
      })
    },
    [actions, toast],
  )
}
