import { CATEGORIE_ARGENT, estCategorieFixe, type Categorie } from '@memome/core'
import { categoriesVisibles, notesDe, useDonnees, type Donnees } from '../../appli/donnees.ts'
import { pluriel } from '../../appli/mois.ts'
import { Bouton } from '../../ui/Bouton.tsx'
import { Pastille } from '../../ui/Reperes.tsx'
import { Explication, Groupe, Rang, TitreEcran } from '../../ui/Surfaces.tsx'
import { useModaleCategorie } from './modale-categorie.ts'

const AFFICHAGES = {
  liste: 'En liste',
  tableau: 'En tableau',
  argent: 'Budget et dépenses',
} as const

/** « 9 notes · En tableau », « Budget et dépenses · fixe » */
function detail(d: Donnees, c: Categorie): string {
  const morceaux =
    c.id === CATEGORIE_ARGENT
      ? [AFFICHAGES.argent]
      : [pluriel(notesDe(d, c.id).length, 'note', 'notes'), AFFICHAGES[c.vue]]
  if (estCategorieFixe(c.id)) morceaux.push('fixe')
  return morceaux.join(' · ')
}

/**
 * Toutes les catégories, dans l'ordre du menu : en toucher une ouvre sa fenêtre, pour changer
 * son nom, sa couleur, son affichage ou sa place, ou pour la supprimer.
 */
export function Categories() {
  const d = useDonnees()
  const ouvrir = useModaleCategorie()
  return (
    <>
      <TitreEcran
        titre="Catégories"
        sousTitre="Touche une catégorie pour changer son nom, sa couleur, son affichage ou sa place, ou pour la supprimer."
        actions={
          <Bouton taille="petit" icone="plus" onClick={() => ouvrir(null)}>
            Nouvelle
          </Bouton>
        }
      />
      <Groupe liste>
        {categoriesVisibles(d).map((c) => (
          <Rang
            key={c.id}
            onClick={() => ouvrir(c.id)}
            debut={<Pastille couleur={c.couleur} />}
            titre={c.nom}
            detail={detail(d, c)}
            fin={<span className="text-base font-semibold text-accent-texte">Modifier</span>}
          />
        ))}
      </Groupe>
      <Explication>
        Notes rapides, Argent et Archives sont fixes : tu peux les renommer, changer leur couleur et
        leur place, pas les supprimer. Une catégorie supprimée envoie ses notes dans Notes rapides.
      </Explication>
    </>
  )
}
