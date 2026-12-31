import {
  formaterEuros as eur,
  formaterFcfa,
  GROUPES_DEPENSES,
  moisPrecedent,
  moisSuivant,
  NOM_EPARGNE,
  NOM_MOUVEMENT,
  totauxDuMois,
  type Genre,
  type LigneBudget,
} from '@memome/core'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useParams } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { useBientot } from '../../appli/bientot.ts'
import { COULEURS_GROUPES } from '../../appli/couleurs.ts'
import { budgetDe, lignesDu, useDonnees } from '../../appli/donnees.ts'
import { NomDuMois, nomDuMois } from '../../appli/mois.ts'
import { LienRond } from '../../ui/Bouton.tsx'
import { Segment, ZoneTexte } from '../../ui/Champs.tsx'
import { Chiffre, GrilleChiffres } from '../../ui/Mesures.tsx'
import { Pastille } from '../../ui/Reperes.tsx'
import { Groupe, Vide } from '../../ui/Surfaces.tsx'
import { Introuvable } from '../erreurs/Introuvable.tsx'

type Type = '' | Exclude<Genre, 'mouvement'>

function Bloc({
  titre,
  lignes,
  couleur,
  droite,
}: {
  titre: string
  lignes: LigneBudget[]
  couleur?: string
  droite: string
}) {
  const bientot = useBientot()
  if (!lignes.length) return null
  return (
    <section className="grid gap-2" aria-label={titre}>
      <div className="flex flex-wrap items-center gap-2.5">
        {couleur && <Pastille couleur={couleur} />}
        <h2 className="min-w-0 flex-1 font-sans text-[1.05rem] leading-tight font-bold tracking-normal">
          {titre}
        </h2>
        <span className="text-[15px] text-gris tabular-nums">{droite}</span>
      </div>
      <Groupe liste>
        {lignes.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => bientot('Corriger une ligne', 4)}
            className="flex min-h-[50px] w-full items-center gap-2.5 bg-surface px-3.5 py-2.5 text-left hover:bg-surface-2"
          >
            <span className="min-w-0 flex-1">
              <strong className="block text-base font-medium [overflow-wrap:anywhere]">
                {l.libelle}
              </strong>
              {l.fcfa > 0 && (
                <small className="block text-mini text-gris">{formaterFcfa(l.fcfa)}</small>
              )}
            </span>
            <b className="font-semibold whitespace-nowrap tabular-nums">{eur(l.centimes, true)}</b>
          </button>
        ))}
      </Groupe>
    </section>
  )
}

export function Mois() {
  const { annee = '', mois = '' } = useParams()
  const d = useDonnees()
  const bientot = useBientot()
  const { state } = useLocation()
  const [saisie, setSaisie] = useState('')
  const [type, setType] = useState<Type>('')
  const champ = useRef<HTMLTextAreaElement>(null)
  const cle = `${annee}-${mois}`
  const valide = /^\d{4}-(0[1-9]|1[0-2])$/.test(cle)

  // Venu du bouton « Dépense » : le curseur attend dans le champ de saisie.
  useEffect(() => {
    if (valide && (state as { saisir?: boolean } | null)?.saisir) champ.current?.focus()
  }, [valide, state, cle])

  if (!valide) return <Introuvable quoi="Ce mois n’existe pas." />

  const budget = budgetDe(d, Number(annee))
  const lignes = lignesDu(d, cle)
  const t = totauxDuMois(lignes)
  const sur = (prevu: number | undefined) => (prevu ? ` sur ${eur(prevu)}` : '')

  return (
    <>
      <title>{`${NomDuMois(cle)} ${annee} · MemoMe`}</title>
      <div className="flex flex-wrap items-center gap-3">
        <LienRond
          to={A.budget(Number(annee))}
          icone="gauche"
          etiquette={`Retour au budget ${annee}`}
        />
        <h1 className="min-w-0 flex-[1_1_11ch] text-[clamp(1.75rem,4.4vw,2.3rem)] leading-[1.1] font-bold">
          {NomDuMois(cle)} {annee}
        </h1>
        <nav aria-label="Autres mois" className="inline-flex gap-1">
          <LienRond to={A.mois(moisPrecedent(cle))} icone="gauche" etiquette="Mois précédent" />
          <LienRond to={A.mois(moisSuivant(cle))} icone="droite" etiquette="Mois suivant" />
        </nav>
      </div>
      <GrilleChiffres>
        <Chiffre libelle="Entrées" valeur={eur(t.entrees)} />
        <Chiffre libelle="Dépenses" valeur={eur(t.depenses)} />
        <Chiffre libelle="Épargne" valeur={eur(t.epargne)} />
        <Chiffre libelle="Reste" valeur={eur(t.reste)} negatif={t.reste < 0} />
      </GrilleChiffres>
      <div className="grid gap-2 rounded-grand border border-ligne bg-surface p-3.5">
        <ZoneTexte
          ref={champ}
          rows={1}
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              if (saisie.trim()) bientot('Ajouter des lignes', 4)
            }
          }}
          placeholder="Courses:45  ou  Taxi:25k"
          aria-label="Nouvelle ligne de budget"
          aria-describedby="aide-saisie"
          enterKeyHint="done"
          className="max-h-[220px] min-h-[52px] w-full rounded-moyen border-[1.5px] border-ligne-forte bg-surface px-3.5 py-3 text-note leading-[1.4] font-medium focus:border-encre"
        />
        <Segment<Type>
          etiquette="Type de ligne"
          style="pilule"
          valeur={type}
          onChange={setType}
          options={[
            { valeur: '', texte: 'Auto' },
            { valeur: 'depense', texte: 'Dépense' },
            { valeur: 'entree', texte: 'Entrée' },
            { valeur: 'epargne', texte: 'Épargne' },
          ]}
        />
        <small id="aide-saisie" className="text-sm text-gris">
          Écris comme dans tes notes : k = mille FCFA, M = million, converti au taux fixe. Colle
          plusieurs lignes d’un coup si tu veux.
        </small>
      </div>
      {lignes.length === 0 && (
        <Groupe>
          <Vide>Rien de noté en {nomDuMois(cle)}.</Vide>
        </Groupe>
      )}
      <Bloc
        titre="Entrées"
        lignes={lignes.filter((l) => l.genre === 'entree')}
        droite={eur(t.entrees)}
      />
      {GROUPES_DEPENSES.map((nom, g) => (
        <Bloc
          key={nom}
          titre={nom}
          couleur={COULEURS_GROUPES[g]}
          lignes={lignes.filter((l) => l.genre === 'depense' && l.groupe === g)}
          droite={eur(t.parGroupe[g]) + sur(budget?.cibles[g])}
        />
      ))}
      <Bloc
        titre={NOM_EPARGNE}
        lignes={lignes.filter((l) => l.genre === 'epargne')}
        droite={eur(t.epargne) + sur(budget?.epargne)}
      />
      <Bloc
        titre={NOM_MOUVEMENT}
        lignes={lignes.filter((l) => l.genre === 'mouvement')}
        droite={eur(t.mouvements)}
      />
    </>
  )
}
