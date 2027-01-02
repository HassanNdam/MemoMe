import { CATEGORIE_NOTES_RAPIDES, CategorieRefusee, estCategorieFixe, type Vue } from '@memome/core'
import { useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { COULEURS_CATEGORIES } from '../../appli/couleurs.ts'
import {
  categoriesVisibles,
  notesDe,
  trouverCategorie,
  useActions,
  useDonnees,
} from '../../appli/donnees.ts'
import { pluriel } from '../../appli/mois.ts'
import { Bouton } from '../../ui/Bouton.tsx'
import { Champ, ChampListe, Segment } from '../../ui/Champs.tsx'
import { Modale } from '../../ui/Modale.tsx'
import { cx } from '../../ui/cx.ts'
import { useToast } from '../../ui/toast.ts'
import { ContexteModaleCategorie } from './modale-categorie.ts'

interface Brouillon {
  id: string | null
  nom: string
  couleur: string
  vue: Vue
  /** Sa place dans le menu : 0 = en premier. */
  rang: number
  erreur: string | null
  /** La fenêtre demande de confirmer la suppression. */
  confirmer: boolean
}

/** Création et modification d'une catégorie, ouvertes depuis le menu, l'accueil ou la catégorie. */
export function FournisseurModaleCategorie({ children }: { children: ReactNode }) {
  const d = useDonnees()
  const actions = useActions()
  const toast = useToast()
  const naviguer = useNavigate()
  const { pathname } = useLocation()
  const [brouillon, setBrouillon] = useState<Brouillon | null>(null)

  const visibles = categoriesVisibles(d)
  const ouvrir = (id: string | null) => {
    const c = id ? trouverCategorie(d, id) : undefined
    const base = { erreur: null, confirmer: false }
    if (c) {
      const rang = visibles.findIndex((k) => k.id === c.id)
      setBrouillon({ ...base, id: c.id, nom: c.nom, couleur: c.couleur, vue: c.vue, rang })
      return
    }
    const prises = new Set(visibles.map((k) => k.couleur))
    const libre: string = COULEURS_CATEGORIES.find((k) => !prises.has(k)) ?? COULEURS_CATEGORIES[0]
    // Une catégorie neuve se range après les tiennes, avant Notes rapides, Argent et Archives.
    const premiereFixe = visibles.findIndex((k) => estCategorieFixe(k.id))
    const rang = premiereFixe < 0 ? visibles.length : premiereFixe
    setBrouillon({ ...base, id: null, nom: '', couleur: libre, vue: 'tableau', rang })
  }
  const fermer = () => setBrouillon(null)
  const changer = (c: Partial<Brouillon>) => brouillon && setBrouillon({ ...brouillon, ...c })
  const existe = !!brouillon?.id
  const autres = visibles.filter((k) => k.id !== brouillon?.id)

  const enregistrer = () => {
    if (!brouillon) return
    try {
      const c = actions.enregistrerCategorie(brouillon)
      fermer()
      if (!existe) {
        toast(`Catégorie « ${c.nom} » créée`)
        // Depuis l'écran des catégories, on y reste : elle apparaît dans la liste.
        if (pathname !== A.categories) naviguer(A.categorie(c.id))
      }
    } catch (e) {
      if (!(e instanceof CategorieRefusee)) throw e
      changer({ erreur: e.message })
    }
  }

  const supprimer = () => {
    if (!brouillon?.id) return
    const id = brouillon.id
    const nom = brouillon.nom
    const deplacees = actions.supprimerCategorie(id)
    fermer()
    if (pathname === A.categorie(id))
      naviguer(A.categorie(CATEGORIE_NOTES_RAPIDES), { replace: true })
    toast(
      deplacees
        ? `« ${nom} » supprimée, ${pluriel(deplacees, 'note rangée', 'notes rangées')} dans Notes rapides`
        : `« ${nom} » supprimée`,
    )
  }

  const nbNotes = brouillon?.id ? notesDe(d, brouillon.id).length : 0
  const confirmer = !!brouillon?.confirmer

  return (
    <ContexteModaleCategorie value={ouvrir}>
      {children}
      <Modale
        titre={
          confirmer
            ? `Supprimer « ${brouillon.nom} » ?`
            : existe
              ? 'Modifier la catégorie'
              : 'Nouvelle catégorie'
        }
        ouverte={brouillon !== null}
        onFermer={fermer}
        actions={
          confirmer ? (
            <>
              <Bouton
                variante="secondaire"
                taille="petit"
                onClick={() => changer({ confirmer: false })}
              >
                Annuler
              </Bouton>
              <Bouton variante="danger" taille="petit" onClick={supprimer}>
                Supprimer la catégorie
              </Bouton>
            </>
          ) : (
            <>
              {existe && brouillon?.id && !estCategorieFixe(brouillon.id) && (
                <Bouton
                  variante="texte"
                  taille="petit"
                  icone="corbeille"
                  className="mr-auto"
                  onClick={() => changer({ confirmer: true })}
                >
                  Supprimer
                </Bouton>
              )}
              <Bouton variante="secondaire" taille="petit" onClick={fermer}>
                Annuler
              </Bouton>
              <Bouton taille="petit" onClick={enregistrer}>
                {existe ? 'Enregistrer' : 'Créer'}
              </Bouton>
            </>
          )
        }
      >
        {confirmer && (
          <p className="text-base">
            {nbNotes > 1
              ? `Ses ${nbNotes} notes iront dans Notes rapides. Elles ne sont pas supprimées.`
              : nbNotes === 1
                ? 'Sa note ira dans Notes rapides. Elle n’est pas supprimée.'
                : 'La catégorie est vide.'}
          </p>
        )}
        {brouillon && !confirmer && (
          <form
            className="grid gap-3.5"
            onSubmit={(e) => {
              e.preventDefault()
              enregistrer()
            }}
          >
            <Champ
              libelle="Nom"
              value={brouillon.nom}
              onChange={(e) => changer({ nom: e.target.value, erreur: null })}
              erreur={brouillon.erreur}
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
                    onClick={() => changer({ couleur: c })}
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
                    onChange={(vue) => changer({ vue })}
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
            {autres.length > 0 && (
              <ChampListe
                libelle="Place dans le menu"
                compact
                value={brouillon.rang}
                onChange={(e) => changer({ rang: Number(e.target.value) })}
              >
                <option value={0}>En premier</option>
                {autres.map((k, i) => (
                  <option key={k.id} value={i + 1}>
                    Après « {k.nom} »
                  </option>
                ))}
              </ChampListe>
            )}
          </form>
        )}
      </Modale>
    </ContexteModaleCategorie>
  )
}
