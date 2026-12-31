import { GROUPES_DEPENSES, TYPES_ENTREES } from '../domaine/constantes.ts'
import type { Budget, Centimes, CleMois, LigneBudget } from '../domaine/types.ts'
import { prevuParMois } from '../domaine/budget.ts'
import { cleMois } from '../domaine/dates.ts'

/** Ce qu'il faut d'une ligne pour compter. Une ligne à la corbeille ne compte pas. */
export type LigneComptable = Pick<LigneBudget, 'genre' | 'groupe' | 'centimes'> & {
  supprimeLe?: string | null
}

export interface TotauxMois {
  /** Les revenus, sans l'argent repris sur l'épargne ni reçu pour d'autres. */
  entrees: Centimes
  depenses: Centimes
  epargne: Centimes
  /** Repris sur l'épargne ou prêté : montré, mais hors des totaux. */
  mouvements: Centimes
  /** Les dépenses de chacun des 5 groupes, dans l'ordre de GROUPES_DEPENSES. */
  parGroupe: Centimes[]
  /** Les entrées de chacun des 5 types, dans l'ordre de TYPES_ENTREES. */
  parTypeEntree: Centimes[]
  /** Entrées moins dépenses moins épargne. */
  reste: Centimes
  nombreLignes: number
}

export interface TotauxAnnee extends Omit<TotauxMois, 'nombreLignes'> {
  annee: number
  /** Les 12 mois, de janvier à décembre. */
  mois: TotauxMois[]
  /** Les mois où au moins une ligne est notée : les moyennes se font sur eux. */
  moisNotes: number
  /** Dépenses moyennes par mois noté, pour chaque groupe. */
  moyenneParGroupe: Centimes[]
  moyenneDepenses: Centimes
  moyenneEpargne: Centimes
}

const zeros = (n: number) => Array.from({ length: n }, () => 0)

export function totauxDuMois(lignes: readonly LigneComptable[]): TotauxMois {
  const t: TotauxMois = {
    entrees: 0,
    depenses: 0,
    epargne: 0,
    mouvements: 0,
    parGroupe: zeros(GROUPES_DEPENSES.length),
    parTypeEntree: zeros(TYPES_ENTREES.length),
    reste: 0,
    nombreLignes: 0,
  }
  for (const l of lignes) {
    if (l.supprimeLe) continue
    t.nombreLignes++
    if (l.genre === 'depense') {
      t.depenses += l.centimes
      t.parGroupe[l.groupe] += l.centimes
    } else if (l.genre === 'entree') {
      t.entrees += l.centimes
      t.parTypeEntree[l.groupe] += l.centimes
    } else if (l.genre === 'epargne') t.epargne += l.centimes
    else t.mouvements += l.centimes
  }
  t.reste = t.entrees - t.depenses - t.epargne
  return t
}

/** Range des lignes par mois. */
export function regrouperParMois<L extends { mois: CleMois }>(
  lignes: readonly L[],
): Map<CleMois, L[]> {
  const parMois = new Map<CleMois, L[]>()
  for (const l of lignes) parMois.set(l.mois, [...(parMois.get(l.mois) ?? []), l])
  return parMois
}

export function totauxDeLAnnee(
  annee: number,
  lignes: readonly (LigneComptable & { mois: CleMois })[],
): TotauxAnnee {
  const parMois = regrouperParMois(lignes)
  const mois = Array.from({ length: 12 }, (_, i) =>
    totauxDuMois(parMois.get(cleMois(annee, i + 1)) ?? []),
  )
  const somme = (f: (t: TotauxMois) => number) => mois.reduce((s, t) => s + f(t), 0)
  const parGroupe = GROUPES_DEPENSES.map((_, g) => somme((t) => t.parGroupe[g]))
  const moisNotes = mois.filter((t) => t.nombreLignes > 0).length
  const moyenne = (c: Centimes) => (moisNotes ? Math.round(c / moisNotes) : 0)
  const depenses = somme((t) => t.depenses)
  const epargne = somme((t) => t.epargne)
  const entrees = somme((t) => t.entrees)
  return {
    annee,
    mois,
    entrees,
    depenses,
    epargne,
    mouvements: somme((t) => t.mouvements),
    parGroupe,
    parTypeEntree: TYPES_ENTREES.map((_, g) => somme((t) => t.parTypeEntree[g])),
    reste: entrees - depenses - epargne,
    moisNotes,
    moyenneParGroupe: parGroupe.map(moyenne),
    moyenneDepenses: moyenne(depenses),
    moyenneEpargne: moyenne(epargne),
  }
}

export interface Comparaison {
  reel: Centimes
  prevu: Centimes
  /** Réel moins prévu : positif quand on dépense plus que prévu. */
  ecart: Centimes
  /** Réel sur prévu (1 = pile le prévu), ou null quand rien n'est prévu. */
  part: number | null
  depasse: boolean
}

export function comparer(reel: Centimes, prevu: Centimes): Comparaison {
  return {
    reel,
    prevu,
    ecart: reel - prevu,
    part: prevu > 0 ? reel / prevu : null,
    depasse: prevu > 0 && reel > prevu,
  }
}

export interface FaceAuBudget {
  /** Chaque groupe face à sa cible du mois. */
  groupes: Comparaison[]
  total: Comparaison
  /** Pour l'épargne, être au-dessus du prévu est une bonne nouvelle : `depasse` le dit sans juger. */
  epargne: Comparaison
}

/** Un mois face au budget de son année. */
export function moisFaceAuBudget(totaux: TotauxMois, budget: Budget): FaceAuBudget {
  return {
    groupes: totaux.parGroupe.map((reel, g) => comparer(reel, budget.cibles[g] ?? 0)),
    total: comparer(totaux.depenses, prevuParMois(budget)),
    epargne: comparer(totaux.epargne, budget.epargne),
  }
}

/** Une année face à son budget : la moyenne par mois noté contre ce qui est prévu par mois. */
export function anneeFaceAuBudget(totaux: TotauxAnnee, budget: Budget): FaceAuBudget {
  return {
    groupes: totaux.moyenneParGroupe.map((reel, g) => comparer(reel, budget.cibles[g] ?? 0)),
    total: comparer(totaux.moyenneDepenses, prevuParMois(budget)),
    epargne: comparer(totaux.moyenneEpargne, budget.epargne),
  }
}

/** Le groupe qui dépasse le plus son prévu, en euros, ou null si aucun ne dépasse. */
export function groupeQuiDepasseLePlus(face: FaceAuBudget): number | null {
  let pire: number | null = null
  face.groupes.forEach((c, g) => {
    if (c.depasse && (pire === null || c.ecart > face.groupes[pire].ecart)) pire = g
  })
  return pire
}

/** Les plus grosses dépenses d'une liste de lignes, de la plus grosse à la plus petite. */
export function plusGrossesDepenses<L extends LigneComptable>(
  lignes: readonly L[],
  nombre = 3,
): L[] {
  return lignes
    .filter((l) => l.genre === 'depense' && !l.supprimeLe)
    .toSorted((a, b) => b.centimes - a.centimes)
    .slice(0, nombre)
}
