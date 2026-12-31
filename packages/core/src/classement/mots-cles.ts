import type { Genre } from '../domaine/types.ts'

/**
 * Les mots clés, quand le dictionnaire ne connaît pas encore un libellé.
 * Ils sont lus dans l'ordre : le premier qui correspond gagne. Les dépenses passent avant les
 * entrées : sans autre indice, « Paris » est une mise, pas un gain.
 *   « =pel »  le libellé est exactement « pel »
 *   « ^cot »  le libellé commence par « cot »
 *   « loyer » le libellé contient « loyer »
 * Les mots propres à une personne (noms, associations, tontines) n'ont rien à faire ici :
 * ils vont dans son dictionnaire, appris de ses propres lignes.
 */
export interface RegleMotsCles {
  genre: Genre
  groupe: number
  mots: readonly string[]
}

export const MOTS_CLES: readonly RegleMotsCles[] = [
  {
    genre: 'epargne',
    groupe: 0,
    mots: [
      '=pel',
      '=pea',
      'livret',
      'ldds',
      'tontine',
      'cotis',
      '^cot',
      'epargne',
      'lclvie',
      'crypto',
    ],
  },
  // Dans les entrées, de l'argent repris sur l'épargne ou reçu pour d'autres n'est pas un revenu
  { genre: 'mouvement', groupe: 0, mots: ['^economie', '^epargne', '^retrait', '^pret'] },
  {
    genre: 'depense',
    groupe: 0,
    mots: [
      'loyer',
      'house',
      '=edf',
      'engie',
      'freebox',
      'freemobile',
      '=free',
      'sosh',
      'bouygues',
      'assurance',
      'mutuel',
      'spotify',
      'netflix',
      'icloud',
      'google',
      'onedrive',
      'canva',
      'chatgpt',
      'cursor',
      'carburant',
      'essence',
      'parking',
      'peage',
      'transport',
      'navigo',
      'uber',
      'heetch',
      '=taxi',
      'frais',
      'banque',
      'agios',
      'incident',
    ],
  },
  {
    genre: 'depense',
    groupe: 1,
    mots: [
      'courses',
      '=eat',
      'pause',
      '=dej',
      'dejeuner',
      'lait',
      'viande',
      'achat',
      'fringue',
      'habit',
      'chaussure',
      'coif',
      'drug',
      'pharma',
      'laverie',
      'maison',
    ],
  },
  {
    genre: 'depense',
    groupe: 2,
    mots: [
      'enjoy',
      'sortie',
      'relax',
      'biere',
      '=bar',
      'cine',
      'resto',
      'voyage',
      'travel',
      'hotel',
      'vacances',
      'train',
      'blabla',
      'anniv',
      'cadeau',
      '=kdo',
      'fete',
      'paris',
      '=fdj',
      '=bet',
      '=foot',
      'sport',
    ],
  },
  {
    genre: 'depense',
    groupe: 3,
    mots: [
      'papa',
      'maman',
      '=dad',
      '=mum',
      'pater',
      'mater',
      'aumone',
      'zakat',
      'zakkat',
      'sadaka',
      '=help',
      '=aide',
      'deuil',
      'famille',
      'scolarite',
    ],
  },
  {
    genre: 'depense',
    groupe: 4,
    mots: [
      'permis',
      'titre',
      'passeport',
      'prefecture',
      'telephone',
      'phone',
      '=tv',
      'garage',
      'voiture',
      'amende',
      'dette',
      'domaine',
      'chantier',
      'terrain',
      '=pc',
      'ordinateur',
    ],
  },
  { genre: 'entree', groupe: 0, mots: ['salaire', 'stage', 'alternance', '^paie'] },
  {
    genre: 'entree',
    groupe: 1,
    mots: ['fiverr', 'fiver', 'upwork', 'malt', 'client', 'payout'],
  },
  { genre: 'entree', groupe: 2, mots: ['chomage', '=caf', 'impot', '=apl', '^avi'] },
  { genre: 'entree', groupe: 3, mots: ['tontine', '^cot', 'rembourse'] },
  { genre: 'entree', groupe: 4, mots: ['vente', 'paris', '=fdj', 'gain'] },
]

/** Vrai si la clé d'un libellé correspond à l'un des mots. */
export function correspond(cle: string, mots: readonly string[]): boolean {
  return mots.some((mot) => {
    if (mot.startsWith('=')) return cle === mot.slice(1)
    if (mot.startsWith('^')) return cle.startsWith(mot.slice(1))
    return cle.includes(mot)
  })
}
