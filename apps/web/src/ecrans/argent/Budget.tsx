import {
  formaterEuros as eur,
  GROUPES_DEPENSES,
  lireJour,
  prevuParMois,
  totauxDeLAnnee,
} from '@memome/core'
import { Link, useParams } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { useBientot } from '../../appli/bientot.ts'
import { COULEURS_GROUPES } from '../../appli/couleurs.ts'
import { budgetDe, useDonnees } from '../../appli/donnees.ts'
import { cleDuMois, nomDuMois } from '../../appli/mois.ts'
import { Bouton, LienRond } from '../../ui/Bouton.tsx'
import { Barre, Chiffre, GrilleChiffres } from '../../ui/Mesures.tsx'
import { Pastille } from '../../ui/Reperes.tsx'
import { Explication, Groupe, Section, TitreEcran, Vide } from '../../ui/Surfaces.tsx'
import { cx } from '../../ui/cx.ts'
import { Introuvable } from '../erreurs/Introuvable.tsx'

export function Budget() {
  const { annee: texte = '' } = useParams()
  const d = useDonnees()
  const bientot = useBientot()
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
        <div>
          <Bouton onClick={() => bientot('Créer un budget', 4)}>Créer le budget {annee}</Bouton>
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
            : { onClick: () => bientot('Modifier le budget', 4), texte: 'Modifier le budget' }
        }
      >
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
          Moyenne sur {t.moisNotes} mois notés.{' '}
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
