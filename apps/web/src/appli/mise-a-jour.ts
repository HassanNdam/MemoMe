/*
 * Les nouvelles versions de l'appli. Le service worker garde l'appli en cache pour qu'elle
 * s'ouvre hors connexion ; quand une nouvelle version arrive, il la télécharge puis prend la main,
 * mais la page ouverte tourne encore l'ancienne. Sans rien faire, la nouvelle ne se montrerait
 * qu'au rechargement suivant : ici, on l'annonce dès qu'elle a pris la main.
 */

type Conteneur = Pick<
  ServiceWorkerContainer,
  'controller' | 'addEventListener' | 'removeEventListener' | 'getRegistration'
>
type Page = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>

export interface OptionsMiseAJour {
  /** Une nouvelle version vient de prendre la main. */
  surNouvelleVersion: () => void
  /** navigator.serviceWorker et document, remplacés dans les tests. */
  conteneur?: Conteneur
  page?: Page
}

/**
 * Annonce chaque nouvelle version, et en cherche une quand l'appli revient au premier plan
 * (l'appli installée peut rester ouverte des jours). Renvoie de quoi arrêter.
 */
export function surveillerMisesAJour({
  surNouvelleVersion,
  conteneur = globalThis.navigator?.serviceWorker,
  page = globalThis.document,
}: OptionsMiseAJour): () => void {
  if (!conteneur || !page) return () => {}
  // À la première visite, le service worker s'installe et prend la main : ce n'est pas une
  // nouvelle version, l'appli affichée est déjà la bonne.
  let controlee = conteneur.controller !== null
  let annoncee = false
  const changement = () => {
    if (!controlee) {
      controlee = true
      return
    }
    if (annoncee) return
    annoncee = true
    surNouvelleVersion()
  }
  const verifier = () => {
    if (page.visibilityState !== 'visible') return
    conteneur
      .getRegistration()
      .then((r) => r?.update())
      .catch(() => {
        // Hors connexion : on cherchera la prochaine fois.
      })
  }
  conteneur.addEventListener('controllerchange', changement)
  page.addEventListener('visibilitychange', verifier)
  return () => {
    conteneur.removeEventListener('controllerchange', changement)
    page.removeEventListener('visibilitychange', verifier)
  }
}

/** Vrai quand le focus est dans un champ : recharger couperait ce qui est en train de s'écrire. */
export function enTrainDEcrire(page: Pick<Document, 'activeElement'> = document): boolean {
  const el = page.activeElement as HTMLElement | null
  if (!el) return false
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable === true
}
