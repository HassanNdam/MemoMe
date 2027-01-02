import { CategorieRefusee, type Categorie } from '@memome/core'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useActions } from '../../appli/donnees.ts'
import { Icone } from '../../ui/Icone.tsx'
import { cx } from '../../ui/cx.ts'

/** Le temps sans frappe au bout duquel le nom s'enregistre, comme le titre d'une note. */
const DELAI_FRAPPE = 500

/**
 * Le nom d'une catégorie, en titre de son écran, modifiable au clic comme le titre d'une note :
 * il s'enregistre une demi-seconde après la dernière touche, ou en quittant le champ. Entrée
 * valide, Échap rend le nom d'avant. Un nom vide ou déjà pris est dit sous le champ et n'est pas
 * enregistré ; en quittant le champ, le dernier nom valable revient.
 */
export function NomCategorie({ categorie }: { categorie: Categorie }) {
  const actions = useActions()
  const idErreur = useId()
  // null tant qu'on n'écrit pas : le champ montre alors le nom enregistré (qui peut changer
  // ailleurs, par la fenêtre de la catégorie ou depuis un autre appareil).
  const [brouillon, setBrouillon] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const auDepart = useRef(categorie.nom)
  const enAttente = useRef<string | null>(null)
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined)

  const enregistrer = (nom: string): boolean => {
    try {
      actions.renommerCategorie(categorie.id, nom)
      setErreur(null)
      return true
    } catch (e) {
      if (!(e instanceof CategorieRefusee)) throw e
      setErreur(e.message)
      return false
    }
  }

  const vider = () => {
    clearTimeout(minuteur.current)
    const nom = enAttente.current
    enAttente.current = null
    return nom === null ? true : enregistrer(nom)
  }

  // En quittant l'écran pendant la frappe, le nom tapé part quand même s'il est valable.
  const idCategorie = categorie.id
  useEffect(
    () => () => {
      clearTimeout(minuteur.current)
      const nom = enAttente.current
      if (nom === null) return
      try {
        actions.renommerCategorie(idCategorie, nom)
      } catch (e) {
        if (!(e instanceof CategorieRefusee)) throw e
      }
    },
    [actions, idCategorie],
  )

  const terminer = () => {
    vider()
    setBrouillon(null)
    setErreur(null)
  }

  const clavier = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      e.currentTarget.blur()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      clearTimeout(minuteur.current)
      enAttente.current = null
      if (categorie.nom !== auDepart.current) enregistrer(auDepart.current)
      setBrouillon(null)
      setErreur(null)
      e.currentTarget.blur()
    }
  }

  return (
    <div className="grid gap-1">
      <input
        value={brouillon ?? categorie.nom}
        aria-label="Nom de la catégorie"
        aria-invalid={erreur ? true : undefined}
        aria-describedby={erreur ? idErreur : undefined}
        title="Touche pour renommer"
        spellCheck={false}
        autoComplete="off"
        enterKeyHint="done"
        onFocus={() => {
          auDepart.current = categorie.nom
          setBrouillon(categorie.nom)
        }}
        onChange={(e) => {
          const nom = e.target.value
          setBrouillon(nom)
          enAttente.current = nom
          clearTimeout(minuteur.current)
          minuteur.current = setTimeout(vider, DELAI_FRAPPE)
        }}
        onBlur={terminer}
        onKeyDown={clavier}
        className={cx(
          '-mx-2 w-[calc(100%+1rem)] min-w-0 rounded-[10px] border-0 bg-transparent px-2 py-0.5',
          'text-[clamp(1.75rem,4.4vw,2.3rem)] leading-[1.1] font-bold text-encre',
          'cursor-text hover:bg-surface-2 focus:bg-surface focus:shadow-[0_2px_0_var(--ligne-forte)]',
          erreur && 'focus:shadow-[0_2px_0_var(--erreur)]',
        )}
      />
      {erreur && (
        <small id={idErreur} role="alert" className="flex items-start gap-1.5 text-sm text-erreur">
          <Icone nom="alerte" className="mt-px size-[15px] flex-none" />
          {erreur} Le nom d’avant reviendra si tu quittes le champ.
        </small>
      )}
    </div>
  )
}
