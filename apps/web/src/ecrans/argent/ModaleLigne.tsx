import { formaterEuros as eur, LigneRefusee, lireMontant, type LigneBudget } from '@memome/core'
import { useState } from 'react'
import {
  CHOIX_CLASSEMENT,
  lireValeurClassement,
  nomClassement,
  valeurClassement,
} from '../../appli/classements.ts'
import { useActions } from '../../appli/donnees.ts'
import { Bouton, BoutonRond } from '../../ui/Bouton.tsx'
import { Champ, ChampListe } from '../../ui/Champs.tsx'
import { Modale } from '../../ui/Modale.tsx'
import { useToast } from '../../ui/toast.ts'

interface Brouillon {
  libelle: string
  valeur: string
  classement: string
  erreur: { champ: 'libelle' | 'valeur'; message: string } | null
}

const brouillonDe = (l: LigneBudget): Brouillon => ({
  libelle: l.libelle,
  valeur: l.valeur,
  classement: valeurClassement(l),
  erreur: null,
})

/**
 * Corriger une ligne du mois : son libellé, son montant tel que tapé, son classement.
 * Ranger une ligne ailleurs apprend le libellé au dictionnaire.
 */
export function ModaleLigne({
  ligne,
  onFermer,
}: {
  ligne: LigneBudget | null
  onFermer: () => void
}) {
  const actions = useActions()
  const toast = useToast()
  const [brouillon, setBrouillon] = useState<Brouillon | null>(null)
  // Une autre ligne s'ouvre : on repart de ce qu'elle contient.
  const [pour, setPour] = useState<string | null>(null)
  if ((ligne?.id ?? null) !== pour) {
    setPour(ligne?.id ?? null)
    setBrouillon(ligne ? brouillonDe(ligne) : null)
  }
  const b = brouillon
  const changer = (c: Partial<Brouillon>) => b && setBrouillon({ ...b, erreur: null, ...c })

  const enregistrer = () => {
    if (!ligne || !b) return
    const classement = lireValeurClassement(b.classement)
    try {
      const r = actions.corrigerLigne(ligne.id, {
        libelle: b.libelle,
        valeur: b.valeur,
        classement,
      })
      onFermer()
      if (!r || r.ligne === ligne) return
      if (!r.reclassee) toast('Ligne corrigée')
      else
        toast(
          `${r.suivantes ? `Rangées dans ${nomClassement(classement)} (${r.suivantes + 1} lignes)` : `Rangée dans ${nomClassement(classement)}`}. Les prochaines « ${r.ligne.libelle} » aussi.`,
        )
    } catch (e) {
      if (!(e instanceof LigneRefusee)) throw e
      changer({ erreur: { champ: e.champ, message: e.message } })
    }
  }

  const supprimer = () => {
    if (!ligne) return
    const ids = actions.jeterLignes([ligne.id])
    onFermer()
    if (ids.length)
      toast('Ligne supprimée', { texte: 'Annuler', faire: () => actions.restaurerLignes(ids) })
  }

  // Ce que vaut le montant tapé, en euros, quand ce n'est pas évident (FCFA, additions).
  const montant = b ? lireMontant(b.valeur) : null
  const conversion =
    montant && (montant.fcfa > 0 || b?.valeur.includes('+'))
      ? `= ${eur(montant.centimes, true)}`
      : ''

  return (
    <Modale
      titre="Corriger la ligne"
      ouverte={ligne !== null}
      onFermer={onFermer}
      actions={
        <>
          {/* Une icône seule : avec un libellé, les trois boutons ne tiennent pas sur un téléphone. */}
          <BoutonRond
            icone="corbeille"
            etiquette="Supprimer la ligne"
            className="mr-auto"
            onClick={supprimer}
          />
          <Bouton variante="secondaire" taille="petit" onClick={onFermer}>
            Annuler
          </Bouton>
          <Bouton taille="petit" type="submit" form="corriger-ligne">
            Enregistrer
          </Bouton>
        </>
      }
    >
      {b && (
        <form
          id="corriger-ligne"
          className="grid gap-3.5"
          onSubmit={(e) => {
            e.preventDefault()
            enregistrer()
          }}
        >
          <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-2.5">
            <Champ
              libelle="Libellé"
              compact
              value={b.libelle}
              onChange={(e) => changer({ libelle: e.target.value })}
              erreur={b.erreur?.champ === 'libelle' ? b.erreur.message : null}
              autoComplete="off"
            />
            <Champ
              libelle="Montant"
              compact
              value={b.valeur}
              onChange={(e) => changer({ valeur: e.target.value })}
              erreur={b.erreur?.champ === 'valeur' ? b.erreur.message : null}
              autoComplete="off"
              aria-describedby={conversion ? 'conversion-ligne' : undefined}
            />
          </div>
          {conversion && (
            <small
              id="conversion-ligne"
              className="-mt-2 text-right text-sm text-gris tabular-nums"
            >
              {conversion}
            </small>
          )}
          <ChampListe
            libelle="Classement"
            compact
            value={b.classement}
            onChange={(e) => changer({ classement: e.target.value })}
          >
            {CHOIX_CLASSEMENT.map((g) => (
              <optgroup key={g.titre} label={g.titre}>
                {g.choix.map((c) => (
                  <option key={c.valeur} value={c.valeur}>
                    {c.nom}
                  </option>
                ))}
              </optgroup>
            ))}
          </ChampListe>
          <small className="-mt-1.5 text-sm text-gris">
            Ranger la ligne ailleurs l’apprend : les prochaines lignes du même nom iront là aussi.
          </small>
        </form>
      )}
    </Modale>
  )
}
