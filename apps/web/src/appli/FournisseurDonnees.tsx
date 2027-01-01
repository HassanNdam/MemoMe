import { jourDe, type Jour } from '@memome/core'
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useToast } from '../ui/toast.ts'
import { ContexteCompte, type Compte } from './compte.ts'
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
import { creerApi, type Api } from './synchro/api.ts'
import { creerMagasinSession, type MagasinSession, type Session } from './synchro/session.ts'
import { Synchro } from './synchro/synchro.ts'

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

interface Installation {
  magasin: Magasin
  sessions: MagasinSession
  api: Api
  synchro: Synchro | null
  demo: boolean
  /** Les vraies données de l'appareil (IndexedDB) : connexion demandée, synchronisation. */
  reelle: boolean
}

/** Les données, la session et la synchronisation, montées une fois pour toute l'appli. */
function installer(
  initiales: Donnees | undefined,
  depot: Depot | undefined,
  aujourdhui: Jour | undefined,
  horloge: Horloge | undefined,
): Installation {
  const sessions = creerMagasinSession()
  // Un jeton refusé (appareil déconnecté à distance, jeton expiré) ferme la session : l'appli se verrouille.
  const api = creerApi({
    jeton: () => sessions.lire()?.jeton ?? null,
    surRefus: () => sessions.ecrire(null),
  })
  const sansSynchro = { sessions, api, synchro: null, reelle: false }
  if (initiales || depot) {
    const source = depot ?? depotMemoire(initiales!)
    return { ...sansSynchro, magasin: new Magasin(source, horloge), demo: false }
  }
  const demo = demoDemandee()
  if (demo) {
    const source = depotMemoire(donneesDemo(aujourdhui ?? jourDe(new Date())))
    return { ...sansSynchro, magasin: new Magasin(source, horloge), demo }
  }
  const source = depotDexie()
  const synchro = new Synchro(source, api, { connecte: () => sessions.lire() !== null })
  return { magasin: new Magasin(source, horloge), sessions, api, synchro, demo, reelle: true }
}

/**
 * Donne les données, les actions et le compte à tout l'arbre. Les données sont lues dans
 * IndexedDB et synchronisées avec le serveur une fois l'appareil connecté ; avec ?demo, ce sont
 * les données d'exemple, en mémoire seulement.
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
  const [{ magasin, sessions, api, synchro, demo, reelle }] = useState(() =>
    installer(initiales, depot, aujourdhui, horloge),
  )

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
  useEffect(() => {
    if (!synchro) return
    const arreter = synchro.demarrer()
    const ecrit = magasin.ecouterEcritures(() => synchro.planifier())
    // Une connexion, ici ou dans un autre onglet : l'échange part tout de suite.
    const connexion = sessions.abonner(() => void synchro.lancer())
    return () => {
      arreter()
      ecrit()
      connexion()
    }
  }, [synchro, magasin, sessions])

  const session = useSyncExternalStore(sessions.abonner, sessions.lire, () => null)
  const compte = useMemo<Compte>(
    () => ({
      session,
      verrouillee: reelle && !session,
      api,
      synchro,
      connecter: (s: Session) => sessions.ecrire(s),
      async deconnecter() {
        try {
          // Ce qui attend part d'abord, s'il y a du réseau ; sinon il partira à la reconnexion.
          await synchro?.lancer()
          await api.appeler('POST', '/auth/logout')
        } catch {
          // Hors connexion ou session déjà fermée : l'appareil se verrouille quand même.
        }
        sessions.ecrire(null)
        await synchro?.compter()
      },
    }),
    [session, reelle, api, synchro, sessions],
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
    <ContexteCompte value={compte}>
      <ContexteActions value={magasin}>
        <ContexteDonnees value={etat}>{children}</ContexteDonnees>
      </ContexteActions>
    </ContexteCompte>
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
