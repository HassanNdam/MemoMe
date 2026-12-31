import {
  formaterEuros as eur,
  GROUPES_DEPENSES,
  lireJour,
  lireMontant,
  NOM_EPARGNE,
  prevuParMois,
  totauxDeLAnnee,
  type Budget as LeBudget,
  type Centimes,
} from '@memome/core'
import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { COULEURS_GROUPES } from '../../appli/couleurs.ts'
import { budgetDe, useActions, useDonnees } from '../../appli/donnees.ts'
import { cleDuMois, nomDuMois } from '../../appli/mois.ts'
import type { Poste } from '../../appli/stockage/magasin.ts'
import { Bouton, LienRond } from '../../ui/Bouton.tsx'
import { Champ } from '../../ui/Champs.tsx'
import { Barre, Chiffre, GrilleChiffres } from '../../ui/Mesures.tsx'
import { Pastille } from '../../ui/Reperes.tsx'
import { Carte, Explication, Groupe, Section, TitreEcran, Vide } from '../../ui/Surfaces.tsx'
import { cx } from '../../ui/cx.ts'
import { Introuvable } from '../erreurs/Introuvable.tsx'

/** « 743 » ou « 12,50 » : ce qu'on montre dans un champ de montant prévu. */
const enTexte = (c: Centimes) => (c ? (c / 100).toLocaleString('fr-FR').replace(/\s/g, '') : '')

/** Un montant prévu par mois, enregistré pendant la frappe. */
function ChampPrevu({
  libelle,
  centimes,
  onChange,
}: {
  libelle: string
  centimes: Centimes
  onChange: (c: Centimes) => void
}) {
  const [texte, setTexte] = useState(() => enTexte(centimes))
  const [erreur, setErreur] = useState<string | null>(null)
  return (
    <Champ
      libelle={libelle}
      compact
      value={texte}
      inputMode="decimal"
      autoComplete="off"
      placeholder="0"
      erreur={erreur}
      onChange={(e) => {
        const v = e.target.value
        setTexte(v)
        const m = v.trim() ? lireMontant(v) : { centimes: 0 }
        setErreur(m ? null : 'Un montant en euros, par exemple 250')
        if (m) onChange(m.centimes)
      }}
      onBlur={() => !erreur && setTexte(enTexte(centimes))}
    />
  )
}

/** Les montants prévus chaque mois, groupe par groupe, et l'épargne. */
function ModifierPrevu({ budget }: { budget: LeBudget }) {
  const actions = useActions()
  const changer = (poste: Poste) => (c: Centimes) => actions.changerPrevu(budget.annee, poste, c)
  return (
    <Carte className="mb-2.5 grid gap-3">
      <p className="text-base text-gris">
        Prévu chaque mois, en euros. C’est enregistré pendant que tu tapes.
      </p>
      <div className="grid gap-3 tablette:grid-cols-2">
        {GROUPES_DEPENSES.map((nom, g) => (
          <ChampPrevu key={nom} libelle={nom} centimes={budget.cibles[g]} onChange={changer(g)} />
        ))}
        <ChampPrevu libelle={NOM_EPARGNE} centimes={budget.epargne} onChange={changer('epargne')} />
      </div>
      <p className="text-base tabular-nums">
        Total : <b>{eur(prevuParMois(budget))}</b> de dépenses et <b>{eur(budget.epargne)}</b>{' '}
        d’épargne par mois.
      </p>
    </Carte>
  )
}

export function Budget() {
  const { annee: texte = '' } = useParams()
  const d = useDonnees()
  const actions = useActions()
  const { state } = useLocation()
  // Venu de « Créer le budget » : les montants prévus s'ouvrent tout de suite.
  const [modifier, setModifier] = useState(
    () => (state as { modifier?: boolean } | null)?.modifier === true,
  )
  // Une autre année : les montants prévus se referment.
  const [pour, setPour] = useState(texte)
  if (pour !== texte) {
    setPour(texte)
    setModifier(false)
  }
  const annee = Number(texte)
  if (!/^\d{4}$/.test(texte)) return <Introuvable quoi="Cette année n’existe pas." />

  const retour = <LienRond to={A.argent} icone="gauche" etiquette="Retour à Argent" />
  const b = budgetDe(d, annee)
  if (!b) {
    return (
      <>
        <TitreEcran avant={retour} titre={`Budget ${annee}`} />
        <Groupe>
          <Vide>Pas encore de budget pour {annee}.</Vide>
        </Groupe>
        <p className="text-base text-gris">
          {budgetDe(d, annee - 1)
            ? `Il reprend les montants prévus en ${annee - 1} : tu pourras les changer.`
            : 'Tu choisiras ensuite ce que tu prévois chaque mois, groupe par groupe.'}
        </p>
        <div>
          <Bouton
            onClick={() => {
              actions.creerBudget(annee)
              setModifier(true)
            }}
          >
            Créer le budget {annee}
          </Bouton>
        </div>
      </>
    )
  }

  const t = totauxDeLAnnee(annee, d.lignes)
  const prevu = prevuParMois(b)
  const auj = lireJour(d.aujourdhui)
  return (
    <>
      <TitreEcran avant={retour} titre={b.titre} />
      <GrilleChiffres>
        <Chiffre libelle="Entrées" valeur={eur(t.entrees)} />
        <Chiffre libelle="Dépenses" valeur={eur(t.depenses)} />
        <Chiffre libelle="Épargne" valeur={eur(t.epargne)} />
        <Chiffre libelle="Reste" valeur={eur(t.reste)} negatif={t.reste < 0} />
      </GrilleChiffres>
      <Section
        titre="Par groupe, en moyenne par mois"
        lien={
          b.archive
            ? undefined
            : {
                onClick: () => setModifier(!modifier),
                texte: modifier ? 'Fermer' : 'Modifier le budget',
              }
        }
      >
        {modifier && !b.archive && <ModifierPrevu budget={b} />}
        <Groupe>
          {GROUPES_DEPENSES.map((nom, g) => {
            const moyenne = t.moyenneParGroupe[g]
            const cible = b.cibles[g] ?? 0
            const partDesDepenses = t.depenses ? t.parGroupe[g] / t.depenses : 0
            return (
              <div
                key={nom}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 bg-surface px-4 py-3"
              >
                <strong className="flex min-w-0 items-center gap-2 text-base font-semibold">
                  <Pastille couleur={COULEURS_GROUPES[g]} />
                  {nom}
                </strong>
                <span className="text-right text-[15px] text-gris tabular-nums">
                  <b className="text-encre">{eur(moyenne)}</b>
                  {cible ? ` / ${eur(cible)}` : ` · ${Math.round(partDesDepenses * 100)} %`}
                </span>
                <div className="col-span-2">
                  {cible ? (
                    <Barre valeur={moyenne} total={cible} couleur={COULEURS_GROUPES[g]} />
                  ) : (
                    <Barre valeur={partDesDepenses} total={1} couleur={COULEURS_GROUPES[g]} />
                  )}
                </div>
              </div>
            )
          })}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 bg-surface px-4 py-3">
            <strong className="text-base font-semibold">Total</strong>
            <span className="text-right text-[15px] text-gris tabular-nums">
              <b className="text-encre">{eur(t.moyenneDepenses)}</b>
              {prevu ? ` / ${eur(prevu)}` : ' par mois'}
            </span>
          </div>
        </Groupe>
        <p className="mt-2 text-base text-gris">
          {t.moisNotes
            ? `Moyenne sur ${t.moisNotes} mois ${t.moisNotes > 1 ? 'notés' : 'noté'}.`
            : 'Aucun mois noté pour l’instant.'}{' '}
          {prevu
            ? `Budget par mois : ${eur(prevu)} de dépenses et ${eur(b.epargne)} d’épargne.`
            : 'Pas de budget prévu cette année-là : le pourcentage dit la part de chaque groupe dans les dépenses.'}
        </p>
      </Section>
      <Section titre="Mois par mois">
        <Groupe liste>
          {t.mois.map((tm, i) => {
            const cle = cleDuMois(annee, i + 1)
            const courant = auj?.annee === annee && auj.mois === i + 1
            const note = tm.nombreLignes > 0
            return (
              <Link
                key={cle}
                to={A.mois(cle)}
                aria-current={courant ? 'date' : undefined}
                className={cx(
                  'grid min-h-[54px] w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-3 text-left tabular-nums',
                  courant ? 'bg-accent-pale' : 'bg-surface hover:bg-surface-2',
                )}
              >
                <strong
                  className={cx('capitalize', note ? 'font-semibold' : 'font-normal text-gris')}
                >
                  {nomDuMois(cle)}
                </strong>
                <span className="text-[15px] text-gris">
                  {note ? `${eur(tm.depenses)} dépensés` : 'Rien de noté'}
                </span>
                <span
                  className={cx(
                    'min-w-[90px] text-right font-semibold',
                    tm.reste < 0 && 'text-erreur',
                  )}
                >
                  {note ? `${tm.reste < 0 ? '' : '+'}${eur(tm.reste)}` : ''}
                </span>
              </Link>
            )
          })}
        </Groupe>
      </Section>
      {b.archive && <Explication>Budget archivé : en lecture seule.</Explication>}
    </>
  )
}
