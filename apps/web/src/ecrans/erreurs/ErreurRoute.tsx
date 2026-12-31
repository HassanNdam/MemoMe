import { isRouteErrorResponse, useRouteError } from 'react-router'
import { classesBouton } from '../../ui/classes-bouton.ts'
import { Logo } from '../../ui/Logo.tsx'

/**
 * Quand un écran plante : une page autonome (la coquille a pu planter aussi), qui dit quoi faire.
 * Les notes ne sont pas touchées : elles sont enregistrées sur l'appareil.
 */
export function ErreurRoute() {
  const erreur = useRouteError()
  const introuvable = isRouteErrorResponse(erreur) && erreur.status === 404
  if (import.meta.env.DEV) console.error(erreur)
  return (
    <main
      id="contenu"
      className="mx-auto grid min-h-dvh max-w-[560px] content-center justify-items-start gap-4 px-6 py-10"
    >
      <Logo className="size-10" />
      <h1 className="text-[2rem] leading-[1.1] font-bold">
        {introuvable ? 'Page introuvable' : 'Quelque chose a coincé'}
      </h1>
      <p className="text-gris">
        {introuvable
          ? 'Cette adresse ne mène à aucun écran de MemoMe.'
          : 'L’écran n’a pas pu s’afficher. Tes notes ne sont pas touchées : recharge la page, ou repars de l’accueil.'}
      </p>
      <div className="flex flex-wrap gap-2.5">
        {!introuvable && (
          <button
            type="button"
            className={classesBouton('principal')}
            onClick={() => location.reload()}
          >
            Recharger
          </button>
        )}
        <a href="/" className={classesBouton(introuvable ? 'principal' : 'secondaire')}>
          Retour à l’accueil
        </a>
      </div>
    </main>
  )
}
