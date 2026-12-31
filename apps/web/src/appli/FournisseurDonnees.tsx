import { jourDe, type Jour } from '@memome/core'
import { useState, type ReactNode } from 'react'
import { donneesDemo } from './demo.ts'
import {
  ContexteDonnees,
  demoDemandee,
  donneesVides,
  type Donnees,
  type EtatDonnees,
} from './donnees.ts'

/** Donne les données à tout l'arbre. Sprint 2 : vides, ou d'exemple avec ?demo ; sprint 3 : IndexedDB. */
export function FournisseurDonnees({
  children,
  initiales,
  aujourdhui,
}: {
  children: ReactNode
  /** Pour les tests : des données et un jour fixés. */
  initiales?: Donnees
  aujourdhui?: Jour
}) {
  const [etat] = useState<EtatDonnees>(() => {
    const jour = aujourdhui ?? jourDe(new Date())
    if (initiales) return { ...initiales, aujourdhui: jour, demo: false }
    const demo = demoDemandee()
    return { ...(demo ? donneesDemo(jour) : donneesVides()), aujourdhui: jour, demo }
  })
  return <ContexteDonnees value={etat}>{children}</ContexteDonnees>
}
