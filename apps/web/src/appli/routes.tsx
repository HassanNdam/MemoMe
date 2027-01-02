import type { RouteObject } from 'react-router'
import { Accueil } from '../ecrans/accueil/Accueil.tsx'
import { Argent } from '../ecrans/argent/Argent.tsx'
import { Budget } from '../ecrans/argent/Budget.tsx'
import { Mois } from '../ecrans/argent/Mois.tsx'
import { Categorie } from '../ecrans/categories/Categorie.tsx'
import { Categories } from '../ecrans/categories/Categories.tsx'
import { Chercher } from '../ecrans/chercher/Chercher.tsx'
import { Connexion } from '../ecrans/connexion/Connexion.tsx'
import { Corbeille } from '../ecrans/corbeille/Corbeille.tsx'
import { Echeances } from '../ecrans/echeances/Echeances.tsx'
import { ErreurRoute } from '../ecrans/erreurs/ErreurRoute.tsx'
import { Introuvable } from '../ecrans/erreurs/Introuvable.tsx'
import { Importer } from '../ecrans/importer/Importer.tsx'
import { EcranNote } from '../ecrans/notes/EcranNote.tsx'
import { Objectifs } from '../ecrans/objectifs/Objectifs.tsx'
import { Rappels } from '../ecrans/rappels/Rappels.tsx'
import { Reglages } from '../ecrans/reglages/Reglages.tsx'
import { Sauvegardes } from '../ecrans/sauvegardes/Sauvegardes.tsx'
import { Coquille } from '../mise-en-page/Coquille.tsx'
import { Racine } from './Racine.tsx'

/** Tous les écrans du prototype. Les adresses sont construites par appli/adresses.ts. */
export const routes: RouteObject[] = [
  {
    element: <Racine />,
    errorElement: <ErreurRoute />,
    children: [
      {
        element: <Coquille />,
        children: [
          { index: true, element: <Accueil /> },
          { path: 'categories', element: <Categories /> },
          { path: 'categories/:id', element: <Categorie /> },
          { path: 'echeances', element: <Echeances /> },
          { path: 'objectifs', element: <Objectifs /> },
          { path: 'chercher', element: <Chercher /> },
          { path: 'argent', element: <Argent /> },
          { path: 'argent/:annee', element: <Budget /> },
          { path: 'argent/:annee/:mois', element: <Mois /> },
          { path: 'reglages', element: <Reglages /> },
          { path: 'reglages/sauvegardes', element: <Sauvegardes /> },
          { path: 'reglages/rappels', element: <Rappels /> },
          { path: 'corbeille', element: <Corbeille /> },
          // La charte en vrais composants : en développement seulement, absente de l'appli compilée.
          ...(import.meta.env.DEV
            ? [
                {
                  path: 'charte',
                  lazy: async () => ({
                    Component: (await import('../ecrans/charte/Charte.tsx')).Charte,
                  }),
                },
              ]
            : []),
          { path: '*', element: <Introuvable /> },
        ],
      },
      // Écrans pleins, sans menu.
      { path: 'notes/:id', element: <EcranNote /> },
      { path: 'importer', element: <Importer /> },
      { path: 'connexion', element: <Connexion /> },
    ],
  },
]
