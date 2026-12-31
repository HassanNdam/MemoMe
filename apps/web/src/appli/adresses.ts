import { cleMois, type CleMois } from '@memome/core'

/**
 * Les adresses des écrans, en un seul endroit : les liens et la table des routes s'y réfèrent.
 * Laravel sert l'appli pour toute adresse qui n'est ni un fichier ni /api : elles marchent en direct.
 */
export const A = {
  accueil: '/',
  categorie: (id: string) =>
    id === 'argent' ? '/argent' : `/categories/${encodeURIComponent(id)}`,
  note: (id: string) => `/notes/${encodeURIComponent(id)}`,
  echeances: '/echeances',
  objectifs: '/objectifs',
  chercher: (q?: string) => (q ? `/chercher?q=${encodeURIComponent(q)}` : '/chercher'),
  argent: '/argent',
  budget: (annee: number) => `/argent/${annee}`,
  mois: (cle: CleMois) => `/argent/${cle.slice(0, 4)}/${cle.slice(5, 7)}`,
  moisDe: (annee: number, mois: number) => A.mois(cleMois(annee, mois)),
  reglages: '/reglages',
  corbeille: '/corbeille',
  importer: (type: 'notes' | 'archives' = 'notes') =>
    type === 'archives' ? '/importer?type=archives' : '/importer',
  connexion: '/connexion',
  charte: '/charte',
} as const
