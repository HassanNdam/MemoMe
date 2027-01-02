import { useEffect, useRef } from 'react'
import { Navigate, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { useToast } from '../ui/toast.ts'
import { A } from './adresses.ts'
import { useCompte } from './compte.ts'
import { enTrainDEcrire, surveillerMisesAJour } from './mise-a-jour.ts'

/**
 * Racine de toutes les routes : renvoie vers la connexion tant que l'appareil n'est pas connecté,
 * remet la page en haut (ou à sa place au retour arrière)
 * et, après chaque changement d'écran, place le focus sur le contenu : le lecteur d'écran
 * annonce le nouvel écran au lieu de rester sur le lien cliqué. Si l'écran a déjà placé
 * le focus dans son contenu (le titre d'une note neuve), il l'y laisse. Elle affiche aussi chaque
 * nouvelle version de l'appli dès qu'elle arrive.
 */
export function Racine() {
  const { pathname, search } = useLocation()
  const { verrouillee } = useCompte()
  const toast = useToast()
  // Une nouvelle version de l'appli a pris la main : la montrer tout de suite, sans couper une
  // frappe en cours (les écritures en attente, elles, survivent au rechargement).
  useEffect(
    () =>
      surveillerMisesAJour({
        surNouvelleVersion: () => {
          if (!enTrainDEcrire()) return location.reload()
          toast('Nouvelle version de MemoMe', {
            texte: 'Recharger',
            faire: () => location.reload(),
          })
        },
      }),
    [toast],
  )
  // Comparer à l'adresse précédente (et non « premier rendu ») : le double passage de StrictMode
  // ne déplace pas le focus au chargement, et le lien « Aller au contenu » reste le premier arrêt.
  const precedente = useRef(pathname)
  useEffect(() => {
    if (precedente.current === pathname) return
    precedente.current = pathname
    const contenu = document.getElementById('contenu')
    if (contenu?.contains(document.activeElement)) return
    contenu?.focus({ preventScroll: true })
  }, [pathname])
  // L'appli est verrouillée tant que l'appareil n'est pas connecté (ADR-0006).
  if (verrouillee && pathname !== A.connexion()) {
    return <Navigate to={A.connexion(pathname + search)} replace />
  }
  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  )
}
