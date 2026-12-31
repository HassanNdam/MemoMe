import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { FournisseurDonnees } from './appli/FournisseurDonnees.tsx'
import { routes } from './appli/routes.tsx'
import { appliquerTheme } from './appli/theme.ts'
import './index.css'
import { FournisseurToast } from './ui/Toast.tsx'

appliquerTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FournisseurToast>
      <FournisseurDonnees>
        <RouterProvider router={createBrowserRouter(routes)} />
      </FournisseurDonnees>
    </FournisseurToast>
  </StrictMode>,
)
