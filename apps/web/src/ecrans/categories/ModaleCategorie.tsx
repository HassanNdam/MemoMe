import { estCategorieFixe, type Vue } from '@memome/core'
import { useState, type ReactNode } from 'react'
import { useBientot } from '../../appli/bientot.ts'
import { COULEURS_CATEGORIES } from '../../appli/couleurs.ts'
import { categoriesVisibles, trouverCategorie, useDonnees } from '../../appli/donnees.ts'
import { Bouton } from '../../ui/Bouton.tsx'
import { Champ, Segment } from '../../ui/Champs.tsx'
import { Modale } from '../../ui/Modale.tsx'
import { cx } from '../../ui/cx.ts'
import { ContexteModaleCategorie } from './modale-categorie.ts'

interface Brouillon {
  id: string | null
  nom: string
  couleur: string
  vue: Vue
}

/** Création et modification d'une catégorie, ouvertes depuis le menu, l'accueil ou la catégorie. */
export function FournisseurModaleCategorie({ children }: { children: ReactNode }) {
  const d = useDonnees()
  const bientot = useBientot()
  const [brouillon, setBrouillon] = useState<Brouillon | null>(null)

  const ouvrir = (id: string | null) => {
    const c = id ? trouverCategorie(d, id) : undefined
    if (c) {
      setBrouillon({ id: c.id, nom: c.nom, couleur: c.couleur, vue: c.vue })
      return
    }
    const prises = new Set(categoriesVisibles(d).map((k) => k.couleur))
    const libre: string = COULEURS_CATEGORIES.find((k) => !prises.has(k)) ?? COULEURS_CATEGORIES[0]
    setBrouillon({ id: null, nom: '', couleur: libre, vue: 'tableau' })
  }
  const fermer = () => setBrouillon(null)
  const existe = !!brouillon?.id

  return (
    <ContexteModaleCategorie value={ouvrir}>
      {children}
      <Modale
        titre={existe ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
        ouverte={brouillon !== null}
        onFermer={fermer}
        actions={
          <>
            {existe && brouillon?.id && !estCategorieFixe(brouillon.id) && (
              <Bouton
                variante="texte"
                taille="petit"
                icone="corbeille"
                className="mr-auto"
                onClick={() => bientot('Supprimer une catégorie', 3)}
              >
                Supprimer
              </Bouton>
            )}
            <Bouton variante="secondaire" taille="petit" onClick={fermer}>
              Annuler
            </Bouton>
            <Bouton
              taille="petit"
              onClick={() => bientot(existe ? 'Modifier une catégorie' : 'Créer une catégorie', 3)}
            >
              {existe ? 'Enregistrer' : 'Créer'}
            </Bouton>
          </>
        }
      >
        {brouillon && (
          <>
            <Champ
              libelle="Nom"
              value={brouillon.nom}
              onChange={(e) => setBrouillon({ ...brouillon, nom: e.target.value })}
              placeholder="Par exemple : Santé, Voyages, Maison"
              autoComplete="off"
              enterKeyHint="done"
              autoFocus
            />
            <fieldset className="grid gap-1.5">
              <legend className="mb-1.5 text-sm leading-tight font-semibold text-gris">
                Couleur
              </legend>
              <div className="flex flex-wrap gap-2">
                {COULEURS_CATEGORIES.map((c, i) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Couleur ${i + 1}`}
                    aria-pressed={brouillon.couleur === c}
                    onClick={() => setBrouillon({ ...brouillon, couleur: c })}
                    className={cx(
                      'size-11 rounded-full border-[3px] shadow-[inset_0_0_0_2px_var(--surface)]',
                      brouillon.couleur === c ? 'border-encre' : 'border-transparent',
                    )}
                    style={{ background: c }}
                  />
                ))}
              </div>
            </fieldset>
            {brouillon.id !== 'argent' && (
              <div className="grid gap-1.5">
                <span className="text-sm leading-tight font-semibold text-gris">Affichage</span>
                <div>
                  <Segment<Vue>
                    etiquette="Affichage"
                    style="statut"
                    valeur={brouillon.vue}
                    onChange={(vue) => setBrouillon({ ...brouillon, vue })}
                    options={[
                      { valeur: 'liste', texte: 'Liste' },
                      { valeur: 'tableau', texte: 'Tableau' },
                    ]}
                  />
                </div>
                <small className="text-sm text-gris">
                  {brouillon.vue === 'tableau'
                    ? 'Colonnes À faire, En cours, Fait, comme Trello.'
                    : 'Une note sous l’autre, comme Notes.'}
                </small>
              </div>
            )}
          </>
        )}
      </Modale>
    </ContexteModaleCategorie>
  )
}
