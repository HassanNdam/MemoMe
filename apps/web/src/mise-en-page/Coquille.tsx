import { CATEGORIE_ARGENT } from '@memome/core'
import { NavLink, Outlet, useLocation } from 'react-router'
import { A } from '../appli/adresses.ts'
import { categoriesVisibles, notesDe, useDonnees } from '../appli/donnees.ts'
import { useCompte, useEtatSynchro } from '../appli/compte.ts'
import { useEnLigne } from '../appli/en-ligne.ts'
import { FournisseurModaleCategorie } from '../ecrans/categories/ModaleCategorie.tsx'
import { useModaleCategorie } from '../ecrans/categories/modale-categorie.ts'
import { LienRond } from '../ui/Bouton.tsx'
import { Icone, type NomIcone } from '../ui/Icone.tsx'
import { Logo } from '../ui/Logo.tsx'
import { Pastille } from '../ui/Reperes.tsx'
import { cx } from '../ui/cx.ts'
import { EtatCourt } from './EtatSynchro.tsx'
import { LienEvitement } from './LienEvitement.tsx'

interface Entree {
  vers: string
  texte: string
  icone: NomIcone
}

/** Les onglets du bas, sur mobile : quatre, le pouce les atteint tous. */
const ONGLETS: Entree[] = [
  { vers: A.accueil, texte: 'Accueil', icone: 'maison' },
  { vers: A.echeances, texte: 'Échéances', icone: 'horloge' },
  { vers: A.argent, texte: 'Argent', icone: 'euro' },
  { vers: A.chercher(), texte: 'Chercher', icone: 'loupe' },
]

/** Le menu latéral, sur ordinateur : les Objectifs y ont leur place. */
const MENU: Entree[] = [
  ONGLETS[0],
  ONGLETS[1],
  { vers: A.objectifs, texte: 'Objectifs', icone: 'cible' },
  ONGLETS[2],
  ONGLETS[3],
]

const LIEN_MENU =
  'zone-tactile flex min-h-[42px] w-full items-center gap-3 rounded-[10px] px-3 text-left text-[15.5px] leading-tight text-encre hover:bg-surface-2'

function LogoAccueil({ className }: { className?: string }) {
  return (
    <NavLink
      to={A.accueil}
      aria-label="MemoMe, accueil"
      className={cx(
        'zone-tactile inline-flex items-center gap-2 font-titre text-[1.3rem] leading-none font-bold tracking-[-0.02em]',
        className,
      )}
    >
      <Logo className="size-[26px]" />
      MemoMe
    </NavLink>
  )
}

function MenuLateral() {
  const d = useDonnees()
  const ouvrirCategorie = useModaleCategorie()
  const categories = categoriesVisibles(d).filter((c) => c.id !== CATEGORIE_ARGENT)
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col gap-0.5 overflow-auto border-r border-ligne bg-surface px-3.5 py-[22px] ordi:flex">
      <LogoAccueil className="px-2.5 pb-[22px]" />
      <nav aria-label="Navigation principale" className="grid gap-0.5">
        {MENU.map((e) => (
          <NavLink
            key={e.vers}
            to={e.vers}
            end={e.vers === A.accueil}
            className={({ isActive }) =>
              cx(
                LIEN_MENU,
                'font-semibold',
                isActive && 'bg-accent-pale [&>svg]:text-accent-texte!',
              )
            }
          >
            <Icone nom={e.icone} className="size-5 text-gris" />
            {e.texte}
          </NavLink>
        ))}
      </nav>
      <nav aria-labelledby="titre-categories" className="mt-[18px] grid gap-0.5">
        <div className="flex items-center justify-between px-3 pb-1">
          <h2
            id="titre-categories"
            className="font-sans text-[13px] leading-none font-semibold tracking-normal text-gris"
          >
            Catégories
          </h2>
          <NavLink
            to={A.categories}
            aria-label="Modifier les catégories"
            className="zone-tactile rounded-md px-1.5 py-1 text-[13px] leading-none font-semibold text-accent-texte hover:bg-surface-2"
          >
            Modifier
          </NavLink>
        </div>
        {categories.map((c) => {
          const nombre = notesDe(d, c.id).length
          return (
            <NavLink
              key={c.id}
              to={A.categorie(c.id)}
              className={({ isActive }) =>
                cx(LIEN_MENU, 'font-medium', isActive && 'bg-accent-pale')
              }
            >
              <Pastille couleur={c.couleur} />
              <span className="min-w-0 flex-1 truncate">{c.nom}</span>
              {nombre > 0 && (
                <span className="text-sm text-gris tabular-nums">
                  {nombre}
                  <span className="sr-only"> notes</span>
                </span>
              )}
            </NavLink>
          )
        })}
        <button
          type="button"
          className={cx(LIEN_MENU, 'font-medium text-gris!')}
          onClick={() => ouvrirCategorie(null)}
        >
          <Icone nom="plus" className="size-[18px]" />
          Nouvelle catégorie
        </button>
      </nav>
      <nav aria-label="Réglages" className="mt-auto grid gap-2 pt-4">
        <EtatCourt className="px-3" />
        <NavLink
          to={A.reglages}
          className={({ isActive }) =>
            cx(LIEN_MENU, 'font-semibold', isActive && 'bg-accent-pale [&>svg]:text-accent-texte!')
          }
        >
          <Icone nom="reglages" className="size-5 text-gris" />
          Réglages
        </NavLink>
      </nav>
    </aside>
  )
}

function BarreHaut() {
  return (
    <header className="sticky top-0 z-20 flex items-center gap-1 bg-fond pt-[max(10px,env(safe-area-inset-top))] pr-2.5 pb-1.5 pl-[18px] ordi:hidden">
      <LogoAccueil />
      <span className="flex-1" />
      <EtatCourt className="px-1.5 max-[359px]:hidden" />
      <LienRond to={A.objectifs} icone="cible" etiquette="Objectifs" />
      <LienRond to={A.reglages} icone="reglages" etiquette="Réglages" />
    </header>
  )
}

function Onglets() {
  const { pathname } = useLocation()
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-ligne bg-surface px-1.5 pt-1.5 pb-[calc(8px+env(safe-area-inset-bottom))] ordi:hidden"
    >
      {ONGLETS.map((e) => {
        // L'onglet Accueil reste allumé dans les catégories et les notes, qu'on ouvre depuis l'accueil.
        const prolonge = e.vers === A.accueil && /^\/(categories|notes)\//.test(pathname)
        return (
          <NavLink
            key={e.vers}
            to={e.vers}
            end={e.vers === A.accueil}
            aria-current={prolonge ? 'page' : undefined}
            className={({ isActive }) =>
              cx(
                'grid min-h-[52px] justify-items-center gap-[3px] py-1.5 text-[12.5px] leading-none font-semibold',
                isActive || prolonge ? 'text-encre [&>svg]:text-accent-texte' : 'text-gris',
              )
            }
          >
            <Icone nom={e.icone} className="size-6" />
            {e.texte}
          </NavLink>
        )
      })}
    </nav>
  )
}

/** Bandeau discret quand le réseau manque : l'appli continue, rien ne se perd. */
export function BandeauHorsConnexion() {
  const enLigne = useEnLigne()
  const { session } = useCompte()
  const { enAttente } = useEtatSynchro()
  if (enLigne) return null
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-moyen bg-surface-2 px-3.5 py-2.5 text-[15px] text-gris ring-1 ring-ligne ring-inset"
    >
      <Icone nom="horsLigne" className="size-[18px]" />
      {session && enAttente
        ? `Hors connexion. ${enAttente === 1 ? '1 changement partira' : `${enAttente} changements partiront`} au retour du réseau.`
        : 'Hors connexion. Tout reste sur cet appareil.'}
    </p>
  )
}

/**
 * La coquille des écrans de navigation : menu latéral et catégories sur ordinateur (900 px et plus),
 * barre du haut et onglets en bas sur mobile. Le contenu défile avec la page.
 */
export function Coquille() {
  return (
    <FournisseurModaleCategorie>
      <LienEvitement />
      <div className="min-h-dvh ordi:grid ordi:grid-cols-[268px_minmax(0,1fr)]">
        <MenuLateral />
        <BarreHaut />
        <main
          id="contenu"
          tabIndex={-1}
          className="mx-auto grid w-full max-w-[1120px] content-start gap-6 px-4 pt-1.5 pb-[calc(94px+env(safe-area-inset-bottom))] outline-none ordi:gap-7 ordi:px-9 ordi:pt-[30px] ordi:pb-14"
        >
          <BandeauHorsConnexion />
          <Outlet />
        </main>
        <Onglets />
      </div>
    </FournisseurModaleCategorie>
  )
}
