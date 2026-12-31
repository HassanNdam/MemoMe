import { jourDe, type Jour } from '@memome/core'
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useToast } from '../ui/toast.ts'
import { donneesDemo } from './demo.ts'
import {
  ContexteActions,
  ContexteDonnees,
  demoDemandee,
  type Donnees,
  type EtatDonnees,
} from './donnees.ts'
import { depotMemoire, type Depot } from './stockage/depot.ts'
import { demanderStockageDurable, depotDexie } from './stockage/depot-dexie.ts'
import { Magasin, type Horloge } from './stockage/magasin.ts'

/** Le jour de l'appareil, relu quand on revient sur l'appli (elle peut rester ouverte la nuit). */
function useAujourdhui(fixe?: Jour): Jour {
  const [jour, setJour] = useState(() => fixe ?? jourDe(new Date()))
  useEffect(() => {
    if (fixe) return
    const relire = () => setJour(jourDe(new Date()))
    document.addEventListener('visibilitychange', relire)
    addEventListener('focus', relire)
    return () => {
      document.removeEventListener('visibilitychange', relire)
      removeEventListener('focus', relire)
    }
  }, [fixe])
  return fixe ?? jour
}

/**
 * Donne les données et les actions à tout l'arbre. Elles sont lues dans IndexedDB ;
 * avec ?demo, ce sont les données d'exemple, en mémoire seulement.
 */
export function FournisseurDonnees({
  children,
  initiales,
  depot,
  aujourdhui,
  horloge,
}: {
  children: ReactNode
  /** Pour les tests : des données en mémoire… */
  initiales?: Donnees
  /** … ou un dépôt choisi (IndexedDB de test). */
  depot?: Depot
  /** … et un jour, une horloge fixés. */
  aujourdhui?: Jour
  horloge?: Horloge
}) {
  const toast = useToast()
  const [{ magasin, demo, reelle }] = useState(() => {
    if (initiales) {
      return { magasin: new Magasin(depotMemoire(initiales), horloge), demo: false, reelle: false }
    }
    if (depot) return { magasin: new Magasin(depot, horloge), demo: false, reelle: false }
    const demo = demoDemandee()
    const source = demo ? depotMemoire(donneesDemo(aujourdhui ?? jourDe(new Date()))) : depotDexie()
    return { magasin: new Magasin(source, horloge), demo, reelle: !demo }
  })

  useEffect(() => magasin.demarrer(), [magasin])
  useEffect(() => {
    if (reelle) demanderStockageDurable()
  }, [reelle])
  useEffect(
    () =>
      magasin.ecouterErreursEcriture(() =>
        toast('Pas pu enregistrer sur cet appareil. Garde l’onglet ouvert et réessaie.'),
      ),
    [magasin, toast],
  )

  const donnees = useSyncExternalStore(magasin.abonner, magasin.lire)
  const erreur = useSyncExternalStore(magasin.abonner, magasin.lireErreur)
  const jour = useAujourdhui(aujourdhui)
  const etat = useMemo<EtatDonnees | null>(
    () => donnees && { ...donnees, aujourdhui: jour, demo },
    [donnees, jour, demo],
  )

  if (erreur) return <StockageIndisponible />
  // Le temps de lire IndexedDB (quelques millisecondes) : rien, plutôt qu'un écran vide qui saute.
  if (!etat) return null
  return (
    <ContexteActions value={magasin}>
      <ContexteDonnees value={etat}>{children}</ContexteDonnees>
    </ContexteActions>
  )
}

function StockageIndisponible() {
  return (
    <main className="mx-auto grid max-w-[560px] gap-3 px-5 py-16">
      <h1 className="text-[1.9rem] leading-tight font-bold">MemoMe ne peut pas lire tes notes</h1>
      <p className="text-base">
        Ce navigateur bloque l’enregistrement sur l’appareil, souvent en navigation privée. Ouvre
        MemoMe dans une fenêtre normale, ou depuis l’icône installée.
      </p>
    </main>
  )
}
