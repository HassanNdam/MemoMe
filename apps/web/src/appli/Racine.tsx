import { useEffect, useRef } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'

/**
 * Racine de toutes les routes : remet la page en haut (ou à sa place au retour arrière)
 * et, après chaque changement d'écran, place le focus sur le contenu : le lecteur d'écran
 * annonce le nouvel écran au lieu de rester sur le lien cliqué.
 */
export function Racine() {
  const { pathname } = useLocation()
  // Comparer à l'adresse précédente (et non « premier rendu ») : le double passage de StrictMode
  // ne déplace pas le focus au chargement, et le lien « Aller au contenu » reste le premier arrêt.
  const precedente = useRef(pathname)
  useEffect(() => {
    if (precedente.current === pathname) return
    precedente.current = pathname
    document.getElementById('contenu')?.focus({ preventScroll: true })
  }, [pathname])
  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  )
}
