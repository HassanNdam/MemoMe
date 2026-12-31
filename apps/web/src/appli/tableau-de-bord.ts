import {
  ajouterJours,
  ecartEnJours,
  estEnRetard,
  GROUPES_DEPENSES,
  groupeQuiDepasseLePlus,
  lireJour,
  moisDe,
  moisFaceAuBudget,
  plusGrossesDepenses,
  prevuParMois,
  totauxDuMois,
  type Centimes,
  type CleMois,
  type LigneBudget,
  type Note,
} from '@memome/core'
import { budgetDe, lignesDu, notesVivantes, parModification, type EtatDonnees } from './donnees.ts'
import { cleDuMois } from './mois.ts'

export interface GroupeDuMois {
  groupe: number
  nom: string
  depense: Centimes
  prevu: Centimes
}

export interface TableauDeBord {
  mois: CleMois
  /** L'année a un budget : sans lui, l'accueil propose de le créer. */
  aBudget: boolean
  depense: Centimes
  prevu: Centimes
  /** Ce qu'on aura dépensé à la fin du mois au rythme actuel ; null le dernier jour ou sans dépense. */
  rythme: Centimes | null
  statuts: { afaire: number; encours: number; fait: number; faitsCeMois: number }
  retards: Note[]
  semaine: Note[]
  objectifs: { faits: number; total: number; casesFaites: number; casesTotal: number }
  groupes: GroupeDuMois[]
  pire: GroupeDuMois | null
  grosses: LigneBudget[]
  paris: { mises: Centimes; gains: Centimes }
  /** Notes en cours qu'on n'a pas touchées depuis 30 jours. */
  endormies: { note: Note; jours: number }[]
  terminesCeMois: Note[]
  sixMois: { mois: CleMois; depense: Centimes; prevu: Centimes; courant: boolean }[]
  recentes: Note[]
}

const JOURS_ENDORMIE = 30

/**
 * Ce que montre l'accueil, calculé par le cœur à partir des données : de quoi décider d'un coup
 * d'œil (s4-8). Relu sur les vraies données le 1er janvier 2027 : un mois ou une année qui
 * commence ne doit pas montrer que des zéros.
 */
export function tableauDeBord(d: EtatDonnees): TableauDeBord {
  const auj = lireJour(d.aujourdhui)
  if (!auj) throw new RangeError(`Jour invalide : ${d.aujourdhui}`)
  const mois = moisDe(d.aujourdhui)
  const vivantes = notesVivantes(d)
  const budget = budgetDe(d, auj.annee)
  const lignes = lignesDu(d, mois)
  const totaux = totauxDuMois(lignes)
  const prevu = budget ? prevuParMois(budget) : 0
  const joursDuMois = new Date(auj.annee, auj.mois, 0).getDate()
  const rythme =
    totaux.depenses > 0 && auj.jour < joursDuMois
      ? Math.round((totaux.depenses / auj.jour) * joursDuMois)
      : null

  const parEcheance = (a: Note, b: Note) => (a.echeance ?? '').localeCompare(b.echeance ?? '')
  const retards = vivantes.filter((n) => estEnRetard(n, d.aujourdhui)).toSorted(parEcheance)
  const semaine = vivantes
    .filter((n) => n.echeance && n.statut !== 'fait')
    .filter((n) => {
      const j = ecartEnJours(n.echeance as string, d.aujourdhui)
      return j >= 0 && j <= 7
    })
    .toSorted(parEcheance)

  const faits = vivantes.filter((n) => n.statut === 'fait')
  const terminesCeMois = parModification(faits.filter((n) => n.faitLe?.startsWith(mois)))
  const objectifs = vivantes.filter((n) => n.objectif)
  const cases = objectifs.flatMap((n) => n.cases)

  const face = budget ? moisFaceAuBudget(totaux, budget) : null
  const groupes = GROUPES_DEPENSES.map((nom, g) => ({
    groupe: g,
    nom,
    depense: totaux.parGroupe[g],
    prevu: budget?.cibles[g] ?? 0,
  }))
  const g = face ? groupeQuiDepasseLePlus(face) : null

  let mises = 0
  let gains = 0
  for (const l of d.lignes) {
    if (l.supprimeLe || !l.mois.startsWith(`${auj.annee}-`)) continue
    if (!/^paris/i.test(l.libelle.normalize('NFKD'))) continue
    if (l.genre === 'depense') mises += l.centimes
    if (l.genre === 'entree') gains += l.centimes
  }

  const limite = ajouterJours(d.aujourdhui, -JOURS_ENDORMIE)
  const endormies = vivantes
    .filter((n) => n.statut === 'encours' && n.modifieLe.slice(0, 10) < limite)
    .map((note) => ({ note, jours: -ecartEnJours(note.modifieLe.slice(0, 10), d.aujourdhui) }))

  const sixMois = Array.from({ length: 6 }, (_, i) => {
    const m = cleDuMois(auj.annee, auj.mois - 5 + i)
    const b = budgetDe(d, Number(m.slice(0, 4)))
    return {
      mois: m,
      depense: totauxDuMois(lignesDu(d, m)).depenses,
      prevu: b ? prevuParMois(b) : 0,
      courant: i === 5,
    }
  })

  return {
    mois,
    aBudget: budget !== undefined,
    depense: totaux.depenses,
    prevu,
    rythme,
    statuts: {
      afaire: vivantes.filter((n) => n.statut === 'afaire').length,
      encours: vivantes.filter((n) => n.statut === 'encours').length,
      fait: faits.length,
      faitsCeMois: terminesCeMois.length,
    },
    retards,
    semaine,
    objectifs: {
      faits: objectifs.filter((n) => n.statut === 'fait').length,
      total: objectifs.length,
      casesFaites: cases.filter((c) => c.faite).length,
      casesTotal: cases.length,
    },
    groupes,
    pire: g === null ? null : groupes[g],
    grosses: plusGrossesDepenses(lignes),
    paris: { mises, gains },
    endormies,
    terminesCeMois,
    sixMois,
    recentes: parModification(vivantes).slice(0, 5),
  }
}
