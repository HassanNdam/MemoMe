import {
  ajouterJours,
  categoriesFixes,
  cleMois,
  creerBudget,
  creerCategorie,
  creerNote,
  lireJour,
  momentDe,
  eurosEnCentimes,
  fcfaEnCentimes,
  type Budget,
  type Case,
  type Categorie,
  type Genre,
  type Jour,
  type LigneBudget,
  type Note,
  type Statut,
} from '@memome/core'
import type { Donnees } from './donnees.ts'

/*
 * Données d'exemple, entièrement inventées : elles servent à voir les écrans remplis
 * (?demo dans l'adresse) et aux tests. Aucune donnée personnelle ne va dans le dépôt (ADR-0004).
 * Les dates sont calculées à partir d'aujourd'hui : il y a toujours un retard, une échéance proche…
 */

const CATEGORIES: [id: string, nom: string, couleur: string, vue: 'liste' | 'tableau'][] = [
  ['famille', 'Famille', '#B0567A', 'tableau'],
  ['maison', 'Perso & maison', '#3F72AF', 'tableau'],
  ['carriere', 'Carrière & formation', '#5E8C61', 'tableau'],
  ['freelance', 'Freelance & business', '#C77B30', 'tableau'],
  ['tech', 'Projets tech', '#2E8A8A', 'tableau'],
  ['idees', 'Idées & livres', '#8667B5', 'liste'],
]

interface ModeleNote {
  id: string
  cat: string
  titre: string
  texte?: string
  cases?: [string, boolean][]
  /** Échéance en jours à partir d'aujourd'hui. */
  dans?: number
  statut?: Statut
  objectif?: boolean
  /** Modifiée il y a tant de jours. */
  modifiee?: number
}

const NOTES: ModeleNote[] = [
  {
    id: 'anniversaire',
    cat: 'famille',
    titre: 'Anniversaire de maman',
    dans: 5,
    statut: 'encours',
    modifiee: 1,
    cases: [
      ['Réserver le restaurant', true],
      ['Commander le gâteau', false],
      ['Prévenir les cousins', false],
    ],
  },
  {
    id: 'photos',
    cat: 'famille',
    titre: 'Envoyer les photos des vacances',
    texte: 'Faire un album partagé plutôt que des pièces jointes.',
    modifiee: 9,
  },
  {
    id: 'vacances',
    cat: 'famille',
    titre: 'Vacances d’été en famille',
    dans: 150,
    objectif: true,
    modifiee: 3,
    cases: [
      ['Choisir la destination', true],
      ['Poser les congés', false],
      ['Réserver le logement', false],
    ],
  },
  {
    id: 'electricite',
    cat: 'maison',
    titre: 'Changer de contrat d’électricité',
    dans: -3,
    modifiee: 12,
    texte: 'Comparer trois offres, garder le compteur actuel.',
  },
  {
    id: 'chambre',
    cat: 'maison',
    titre: 'Repeindre la chambre',
    statut: 'encours',
    modifiee: 2,
    cases: [
      ['Choisir la couleur', true],
      ['Acheter la peinture', true],
      ['Poncer les murs', false],
      ['Deux couches', false],
    ],
  },
  { id: 'lavabo', cat: 'maison', titre: 'Réparer la fuite du lavabo', statut: 'fait', modifiee: 2 },
  {
    id: 'certification',
    cat: 'carriere',
    titre: 'Certification cloud',
    dans: 40,
    statut: 'encours',
    objectif: true,
    modifiee: 4,
    cases: [
      ['Suivre le cours', true],
      ['Faire les examens blancs', true],
      ['Réserver l’examen', false],
    ],
  },
  {
    id: 'cv',
    cat: 'carriere',
    titre: 'Mettre à jour le CV',
    dans: 2,
    modifiee: 6,
    texte: 'Ajouter les deux dernières missions.',
  },
  {
    id: 'formation',
    cat: 'carriere',
    titre: 'Terminer la formation Laravel',
    statut: 'fait',
    objectif: true,
    modifiee: 15,
    cases: [
      ['Les bases', true],
      ['Les tests', true],
      ['Le déploiement', true],
    ],
  },
  {
    id: 'devis',
    cat: 'freelance',
    titre: 'Devis site vitrine pour la boulangerie',
    dans: -1,
    modifiee: 5,
  },
  {
    id: 'facture',
    cat: 'freelance',
    titre: 'Relancer la facture de novembre',
    dans: 0,
    statut: 'encours',
    modifiee: 1,
  },
  {
    id: 'traduction',
    cat: 'freelance',
    titre: 'Traduction du guide utilisateur',
    statut: 'fait',
    modifiee: 20,
  },
  {
    id: 'appli',
    cat: 'tech',
    titre: 'Appli de notes : intégrer les écrans',
    dans: 10,
    statut: 'encours',
    modifiee: 0,
    texte: 'Composants, thèmes, mises en page, routes.',
  },
  {
    id: 'espagnol',
    cat: 'tech',
    titre: 'Apprendre l’espagnol avec une appli',
    statut: 'encours',
    modifiee: 45,
  },
  { id: 'domotique', cat: 'tech', titre: 'Monter un serveur domotique', modifiee: 30 },
  {
    id: 'livres',
    cat: 'idees',
    titre: 'Livres à lire',
    modifiee: 8,
    texte:
      'Un roman policier pour les vacances\nUn livre sur l’architecture logicielle\nLa biographie d’un architecte',
  },
  {
    id: 'cadeaux',
    cat: 'idees',
    titre: 'Idées de cadeaux',
    modifiee: 11,
    texte: 'Une plante, un abonnement de musique, un atelier poterie.',
  },
  { id: 'ampoules', cat: 'notes', titre: 'Acheter des ampoules', modifiee: 1 },
  { id: 'garage', cat: 'notes', titre: 'Appeler le garage pour la révision', dans: 1, modifiee: 0 },
  {
    id: 'budget-voyage',
    cat: 'argent',
    titre: 'Mettre de côté pour le voyage',
    texte: '150 € par mois de janvier à juin.',
    modifiee: 7,
  },
]

const instantIlYa = (jours: number, maintenant: Date) =>
  new Date(maintenant.getTime() - jours * 86_400_000 - 3_600_000).toISOString()

function note(m: ModeleNote, aujourdhui: Jour, maintenant: Date): Note {
  const quand = momentDe(maintenant)
  const cases: Case[] = (m.cases ?? []).map(([texte, faite]) => ({ texte, faite }))
  const n = creerNote(
    {
      id: m.id,
      categorieId: m.cat,
      titre: m.titre,
      texte: m.texte,
      cases,
      echeance: m.dans === undefined ? null : ajouterJours(aujourdhui, m.dans),
      objectif: m.objectif,
      sources: [],
    },
    quand,
  )
  const modifieLe = instantIlYa(m.modifiee ?? 0, maintenant)
  return {
    ...n,
    statut: m.statut ?? 'afaire',
    faitLe: m.statut === 'fait' ? ajouterJours(aujourdhui, -(m.modifiee ?? 0)) : null,
    creeLe: instantIlYa((m.modifiee ?? 0) + 20, maintenant),
    modifieLe,
  }
}

/** Une note d'archive, telle qu'on l'aurait tapée dans les notes du téléphone. */
function archive(maintenant: Date, annee: number): Note {
  const n = creerNote(
    {
      id: `archive-${annee}`,
      categorieId: 'archives',
      titre: `Dépenses ${annee} (exemple)`,
      texte: [
        'Janvier',
        'Entrée',
        'Salaire:2400',
        'Dépenses',
        'Loyer:780',
        'Courses:85+64',
        'Taxi:5k',
        'T:934',
        '',
        'Février',
        'Entrée',
        'Salaire:2400',
        'Dépenses',
        'Loyer:780',
        'Cinéma:24',
      ].join('\n'),
      sources: ['Notes du téléphone'],
    },
    momentDe(maintenant),
  )
  return { ...n, archive: true, modifieLe: instantIlYa(60, maintenant) }
}

/*
 * Lignes d'un mois : [libellé, valeur tapée, genre, groupe].
 * Les montants varient d'un mois à l'autre pour que les colonnes des 6 derniers mois vivent.
 */
type ModeleLigne = [string, string, Genre, number]
const MOIS_TYPE: ModeleLigne[] = [
  ['Salaire', '2400', 'entree', 0],
  ['Loyer', '780', 'depense', 0],
  ['Électricité', '62', 'depense', 0],
  ['Internet', '30', 'depense', 0],
  ['Courses', '85', 'depense', 1],
  ['Courses', '64', 'depense', 1],
  ['Pharmacie', '18', 'depense', 1],
  ['Essence', '55', 'depense', 1],
  ['Restaurant', '42', 'depense', 2],
  ['Cinéma', '24', 'depense', 2],
  ['Taxi', '5k', 'depense', 2],
  ['Aide à la famille', '150', 'depense', 3],
  ['Livret', '300', 'epargne', 0],
]
const EXTRAS: Record<number, ModeleLigne[]> = {
  0: [
    ['Facture site vitrine', '450', 'entree', 1],
    ['Courses', '112', 'depense', 1],
    ['Cadeaux de fin d’année', '210', 'depense', 3],
    ['Paris foot', '20', 'depense', 2],
    ['Paris foot', '10', 'entree', 4],
    ['Repris sur le livret', '200', 'mouvement', 0],
  ],
  1: [
    ['Train', '89', 'depense', 2],
    ['Passeport', '86', 'depense', 4],
  ],
  2: [
    ['Concert', '55', 'depense', 2],
    ['Traduction', '350', 'entree', 1],
  ],
  3: [['Réparation du vélo', '60', 'depense', 4]],
  4: [['Week-end à la mer', '240', 'depense', 2]],
  5: [['Assurance habitation', '145', 'depense', 0]],
}

function ligne(
  mois: string,
  [libelle, valeur, genre, groupe]: ModeleLigne,
  i: number,
  facteur: number,
  maintenant: Date,
): LigneBudget {
  const fcfa = valeur.endsWith('k') ? Number(valeur.slice(0, -1)) * 1000 : 0
  // Les dépenses courantes varient d'un mois à l'autre ; loyer, salaire et épargne restent fixes.
  const euros = Math.round(Number(valeur) * (genre === 'depense' && i > 3 ? facteur : 1))
  return {
    id: `${mois}-${i}`,
    mois,
    libelle,
    valeur: fcfa ? valeur : String(euros),
    centimes: fcfa ? fcfaEnCentimes(fcfa) : eurosEnCentimes(euros),
    fcfa,
    genre,
    groupe,
    ordre: i,
    modifieLe: maintenant.toISOString(),
    supprimeLe: null,
  }
}

export function donneesDemo(aujourdhui: Jour, maintenant = new Date()): Donnees {
  const quand = momentDe(maintenant)
  const j = lireJour(aujourdhui)
  if (!j) throw new RangeError(`Jour invalide : ${aujourdhui}`)

  const categories: Categorie[] = [
    ...CATEGORIES.map(([id, nom, couleur, vue], i) =>
      creerCategorie({ id, nom, couleur, vue, ordre: i + 1 }, quand),
    ),
    ...categoriesFixes(quand),
  ]
  // Notes rapides en tête, comme dans le prototype.
  const notesRapides = categories.find((c) => c.id === 'notes')
  if (notesRapides) notesRapides.ordre = 0

  const notes = [
    ...NOTES.map((m) => note(m, aujourdhui, maintenant)),
    archive(maintenant, j.annee - 4),
  ]

  const budgets: Budget[] = [
    creerBudget(
      { annee: j.annee, cibles: [95_000, 45_000, 25_000, 15_000, 10_000], epargne: 30_000 },
      quand,
    ),
    {
      ...creerBudget(
        { annee: j.annee - 1, cibles: [90_000, 42_000, 25_000, 15_000, 10_000], epargne: 25_000 },
        quand,
      ),
      archive: true,
    },
  ]

  const lignes: LigneBudget[] = []
  for (let recul = 0; recul < 6; recul++) {
    const date = new Date(j.annee, j.mois - 1 - recul, 1)
    const mois = cleMois(date.getFullYear(), date.getMonth() + 1)
    const facteur = [1.12, 0.94, 1.03, 0.9, 1.08, 0.97][recul]
    const modeles = [...MOIS_TYPE, ...(EXTRAS[recul] ?? [])]
    modeles.forEach((m, i) => lignes.push(ligne(mois, m, i, facteur, maintenant)))
  }

  return { categories, notes, budgets, lignes, dictionnaire: [] }
}
