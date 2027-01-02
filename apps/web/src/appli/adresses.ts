import { cleMois, type CleMois } from '@memome/core'

/**
 * Les adresses des écrans, en un seul endroit : les liens et la table des routes s'y réfèrent.
 * Laravel sert l'appli pour toute adresse qui n'est ni un fichier ni /api : elles marchent en direct.
 */
export const A = {
  accueil: '/',
  /** Toutes les catégories, pour les modifier. */
  categories: '/categories',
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
  /** Les sauvegardes (serveur, Google Drive, iCloud Drive) et la restauration. */
  sauvegardes: '/reglages/sauvegardes',
  /** L'e-mail du matin et les notifications. */
  rappels: '/reglages/rappels',
  corbeille: '/corbeille',
  importer: (type: 'notes' | 'archives' = 'notes') =>
    type === 'archives' ? '/importer?type=archives' : '/importer',
  /** La connexion, puis retour à l'écran demandé. */
  connexion: (retour?: string) =>
    retour && retour !== '/' ? `/connexion?retour=${encodeURIComponent(retour)}` : '/connexion',
  charte: '/charte',
} as const

/** Une adresse de retour sûre : un écran de l'appli, jamais un autre site (« //exemple.fr »). */
export function retourSur(retour: string | null): string {
  return retour && retour.startsWith('/') && !retour.startsWith('//') ? retour : A.accueil
}
