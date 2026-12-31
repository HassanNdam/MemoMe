import {
  GROUPES_DEPENSES,
  NOM_EPARGNE,
  NOM_MOUVEMENT,
  TYPES_ENTREES,
  type Classement,
  type Genre,
} from '@memome/core'

/** Le nom d'un classement, tel qu'on le lit sous une ligne : « Vie courante », « Salaire »… */
export function nomClassement(c: Classement): string {
  if (c.genre === 'entree') return TYPES_ENTREES[c.groupe]
  if (c.genre === 'epargne') return NOM_EPARGNE
  if (c.genre === 'mouvement') return 'Repris sur l’épargne ou prêté'
  return GROUPES_DEPENSES[c.groupe]
}

/** Un classement dans un <select> : « depense-1 ». */
export const valeurClassement = (c: Classement): string => `${c.genre}-${c.groupe}`

export function lireValeurClassement(valeur: string): Classement {
  const [genre, groupe] = valeur.split('-')
  return { genre: genre as Genre, groupe: Number(groupe) }
}

/** Les choix du classement d'une ligne, par groupes d'options. */
export const CHOIX_CLASSEMENT: { titre: string; choix: { valeur: string; nom: string }[] }[] = [
  {
    titre: 'Dépense',
    choix: GROUPES_DEPENSES.map((nom, g) => ({ valeur: `depense-${g}`, nom })),
  },
  {
    titre: 'Entrée',
    choix: TYPES_ENTREES.map((nom, g) => ({ valeur: `entree-${g}`, nom })),
  },
  {
    titre: 'Ni dépense ni entrée',
    choix: [
      { valeur: 'epargne-0', nom: NOM_EPARGNE },
      { valeur: 'mouvement-0', nom: NOM_MOUVEMENT },
    ],
  },
]
