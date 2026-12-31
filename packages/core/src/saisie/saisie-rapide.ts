// La saisie rapide de l'accueil : « Appeler le garage #perso @15/01 ».
//   #mot      range la note dans la catégorie dont le nom commence par ce mot
//   @15/01    échéance au 15 janvier (l'an prochain si la date est passée)
//   @15/01/27 ou @15/01/2027  échéance avec l'année
//   @demain, @aujourdhui (ou @auj)
import { cleDeLibelle } from '../classement/cle.ts'
import { ajouterJours, creerJour, lireJour } from '../domaine/dates.ts'
import type { Categorie, Jour } from '../domaine/types.ts'

export interface SaisieRapide {
  titre: string
  /** La catégorie trouvée par #mot, ou null (la note ira dans Notes rapides). */
  categorieId: string | null
  echeance: Jour | null
}

type CategorieConnue = Pick<Categorie, 'id' | 'nom'> & { supprimeLe?: string | null }

function trouverCategorie(mot: string, categories: readonly CategorieConnue[]): string | null {
  const cle = cleDeLibelle(mot)
  if (!cle) return null
  const vivantes = categories.filter((c) => !c.supprimeLe)
  const exacte = vivantes.find((c) => cleDeLibelle(c.nom) === cle || c.id === cle)
  const debut = vivantes.find((c) => cleDeLibelle(c.nom).startsWith(cle) || c.id.startsWith(cle))
  return (exacte ?? debut)?.id ?? null
}

function lireDate(j: string, m: string, a: string | undefined, aujourdhui: Jour): Jour | null {
  const auj = lireJour(aujourdhui)
  if (!auj) throw new RangeError(`Jour invalide : « ${aujourdhui} »`)
  if (a) return creerJour(a.length === 2 ? 2000 + Number(a) : Number(a), Number(m), Number(j))
  const cetteAnnee = creerJour(auj.annee, Number(m), Number(j))
  // Le 29 février n'existe pas toutes les années : on le cherche aussi l'an prochain
  if (cetteAnnee && cetteAnnee >= aujourdhui) return cetteAnnee
  return creerJour(auj.annee + 1, Number(m), Number(j))
}

export function lireSaisieRapide(
  texte: string,
  categories: readonly CategorieConnue[],
  aujourdhui: Jour,
): SaisieRapide {
  let categorieId: string | null = null
  let echeance: Jour | null = null
  let reste = texte.replace(/(^|\s)#([\p{L}\d-]+)/gu, (tout, espace: string, mot: string) => {
    const id = trouverCategorie(mot, categories)
    if (!id) return tout
    categorieId ??= id
    return espace
  })
  reste = reste.replace(
    /(^|\s)@(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?(?=\s|$)/,
    (tout, espace: string, j: string, m: string, a: string | undefined) => {
      const jour = lireDate(j, m, a, aujourdhui)
      if (!jour) return tout
      echeance = jour
      return espace
    },
  )
  if (!echeance) {
    reste = reste.replace(
      /(^|\s)@(aujourd['’]?hui|auj|demain)(?=\s|$)/iu,
      (_, espace: string, mot: string) => {
        echeance = /^demain$/i.test(mot) ? ajouterJours(aujourdhui, 1) : aujourdhui
        return espace
      },
    )
  }
  return { titre: reste.trim().replace(/\s+/g, ' '), categorieId, echeance }
}
