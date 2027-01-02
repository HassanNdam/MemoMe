import { cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { FournisseurToast } from '../ui/Toast.tsx'
import { donneesDemo } from './demo.ts'
import { donneesVides, type Donnees } from './donnees.ts'
import { FournisseurDonnees } from './FournisseurDonnees.tsx'
import { routes } from './routes.tsx'

const JOUR = '2026-12-31'

function ouvrir(
  adresse: string,
  donnees: Donnees = donneesDemo(JOUR, new Date('2026-12-31T10:00:00Z')),
) {
  const routeur = createMemoryRouter(routes, { initialEntries: [adresse] })
  render(
    <FournisseurToast>
      <FournisseurDonnees initiales={donnees} aujourdhui={JOUR}>
        <RouterProvider router={routeur} />
      </FournisseurDonnees>
    </FournisseurToast>,
  )
  return routeur
}

const titre = () => screen.getByRole('heading', { level: 1 })

afterEach(cleanup)

/** Chaque écran du prototype, son adresse et le titre qu'il affiche. */
const ECRANS: [adresse: string, titre: string | RegExp][] = [
  ['/', 'Aujourd’hui'],
  ['/categories', 'Catégories'],
  ['/categories/maison', 'Perso & maison'],
  ['/categories/idees', 'Idées & livres'],
  ['/categories/archives', 'Archives'],
  ['/notes/chambre', 'Repeindre la chambre'],
  ['/notes/archive-2022', 'Dépenses 2022 (exemple)'],
  ['/echeances', 'Échéances'],
  ['/objectifs', 'Objectifs'],
  ['/chercher', 'Chercher'],
  ['/argent', 'Argent'],
  ['/argent/2026', 'Budget 2026'],
  ['/argent/2026/12', 'Décembre 2026'],
  ['/reglages', 'Réglages'],
  ['/reglages/sauvegardes', 'Sauvegardes'],
  ['/reglages/rappels', 'Rappels'],
  ['/importer', 'Importer tes notes'],
  ['/importer?type=archives', 'Importer tes archives'],
  ['/connexion', 'Connexion'],
]

describe('tous les écrans, avec les données d’exemple', () => {
  it.each(ECRANS)('%s affiche « %s »', (adresse, attendu) => {
    ouvrir(adresse)
    expect(titre().textContent).toMatch(attendu)
  })
})

describe('tous les écrans, sans aucune donnée', () => {
  it.each(ECRANS.filter(([a]) => !/maison|idees|chambre|archive-|2026\b(?!\/)/.test(a)))(
    '%s s’affiche',
    (adresse) => {
      ouvrir(adresse, donneesVides())
      expect(titre()).toBeTruthy()
    },
  )

  it('l’accueil invite à importer et à créer le budget de l’année', () => {
    ouvrir('/', donneesVides())
    expect(screen.getByText('Tes notes du prototype viendront ici')).toBeTruthy()
    const annee = JOUR.slice(0, 4)
    expect(screen.getByText(`Pas encore de budget ${annee}`)).toBeTruthy()
    expect(screen.getByRole('link', { name: new RegExp(`Créer le budget ${annee}`) })).toBeTruthy()
    expect(screen.getByText(/Rien de noté en/)).toBeTruthy()
  })

  it('les échéances disent comment en ajouter', () => {
    ouvrir('/echeances', donneesVides())
    expect(screen.getByText(/Aucune échéance/)).toBeTruthy()
  })
})

describe('adresses inconnues', () => {
  it.each([
    ['/nimporte-quoi', /aucun écran/],
    ['/categories/inconnue', /n’existe pas/],
    ['/argent/2026/13', /Ce mois n’existe pas/],
    ['/argent/abc', /Cette année n’existe pas/],
  ])('%s mène à la page introuvable, menu compris', (adresse, texte) => {
    ouvrir(adresse)
    expect(titre().textContent).toBe('Page introuvable')
    expect(screen.getByText(texte)).toBeTruthy()
    expect(
      screen.getAllByRole('navigation', { name: 'Navigation principale' }).length,
    ).toBeGreaterThan(0)
  })

  it('une note qui n’existe plus le dit', () => {
    ouvrir('/notes/disparue')
    expect(titre().textContent).toBe('Note introuvable')
  })

  it('la catégorie Argent renvoie vers l’écran Argent', async () => {
    const routeur = ouvrir('/categories/argent')
    expect(await screen.findByRole('heading', { level: 1, name: 'Argent' })).toBeTruthy()
    expect(routeur.state.location.pathname).toBe('/argent')
  })
})

describe('accessibilité de la coquille', () => {
  it('a un lien d’évitement vers le contenu', () => {
    ouvrir('/')
    const lien = screen.getByRole('link', { name: 'Aller au contenu' })
    expect(lien.getAttribute('href')).toBe('#contenu')
    expect(document.getElementById('contenu')?.tagName).toBe('MAIN')
  })

  it('marque l’écran en cours dans la navigation', () => {
    ouvrir('/echeances')
    const liens = screen.getAllByRole('link', { name: 'Échéances' })
    expect(liens.some((l) => l.getAttribute('aria-current') === 'page')).toBe(true)
  })

  it('donne un nom à chaque bouton rond', () => {
    ouvrir('/notes/chambre')
    for (const b of screen.getAllByRole('button')) {
      expect(
        b.textContent?.trim() || b.getAttribute('aria-label'),
        b.outerHTML.slice(0, 80),
      ).toBeTruthy()
    }
  })

  it('dit le statut d’une note par son texte, pas seulement par sa couleur', () => {
    ouvrir('/categories/maison')
    expect(screen.getAllByText('En cours').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Fait').length).toBeGreaterThan(0)
  })
})
