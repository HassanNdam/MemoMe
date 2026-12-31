import {
  CATEGORIE_ARGENT,
  formaterEuros as eur,
  lireJour,
  moisDe,
  prevuParMois,
  totauxDeLAnnee,
  totauxDuMois,
} from '@memome/core'
import { Link, useNavigate } from 'react-router'
import { A } from '../../appli/adresses.ts'
import {
  budgetDe,
  lignesDu,
  notesDe,
  parModification,
  trouverCategorie,
  useActions,
  useDonnees,
} from '../../appli/donnees.ts'
import { NomDuMois } from '../../appli/mois.ts'
import { Bouton, LienBouton } from '../../ui/Bouton.tsx'
import { Icone } from '../../ui/Icone.tsx'
import { Barre } from '../../ui/Mesures.tsx'
import { Pastille } from '../../ui/Reperes.tsx'
import { Explication, Groupe, Rang, Section, TitreEcran, Vide } from '../../ui/Surfaces.tsx'
import { RangNote } from '../notes/RangNote.tsx'

export function Argent() {
  const d = useDonnees()
  const actions = useActions()
  const naviguer = useNavigate()
  const annee = lireJour(d.aujourdhui)?.annee ?? 0
  const mois = moisDe(d.aujourdhui)
  const tous = d.budgets.filter((b) => !b.supprimeLe).toSorted((a, b) => b.annee - a.annee)
  const budgets = tous.filter((b) => !b.archive)
  const archives = tous.filter((b) => b.archive)
  const notes = parModification(notesDe(d, CATEGORIE_ARGENT))
  const couleur = trouverCategorie(d, CATEGORIE_ARGENT)?.couleur ?? '#6F7F2A'

  return (
    <>
      <TitreEcran
        avant={<Pastille couleur={couleur} grande />}
        titre="Argent"
        actions={
          <LienBouton
            variante="argent"
            taille="petit"
            icone="plus"
            to={A.mois(mois)}
            state={{ saisir: true }}
          >
            Ajouter une dépense
          </LienBouton>
        }
      />
      <Explication>
        Touche « Ajouter une dépense » et écris comme dans tes notes : Courses:45 ou Taxi:25k. C’est
        converti et classé tout seul.
      </Explication>
      <Section titre="Budgets">
        <div className="grid gap-2.5">
          {budgets.length === 0 && (
            <Groupe>
              <Vide>Aucun budget.</Vide>
            </Groupe>
          )}
          {budgets.map((b) => {
            const prevu = prevuParMois(b)
            if (b.annee === annee) {
              const t = totauxDuMois(lignesDu(d, mois))
              return (
                <Link
                  key={b.id}
                  to={A.budget(b.annee)}
                  className="grid gap-2.5 rounded-grand border border-ligne bg-surface p-[18px] hover:border-ligne-forte"
                >
                  <h3 className="text-[1.15rem] leading-tight font-bold">{b.titre}</h3>
                  <span className="flex flex-wrap justify-between gap-3 text-[15px] text-gris tabular-nums">
                    <span>
                      {NomDuMois(mois)} : <b className="text-encre">{eur(t.depenses)}</b> dépensés
                    </span>
                    <span>Prévu : {eur(prevu)}</span>
                  </span>
                  <Barre
                    valeur={t.depenses}
                    total={prevu}
                    libelle={`${eur(t.depenses)} dépensés sur ${eur(prevu)} prévus`}
                  />
                </Link>
              )
            }
            const t = totauxDeLAnnee(b.annee, d.lignes)
            return (
              <Link
                key={b.id}
                to={A.budget(b.annee)}
                className="grid gap-2.5 rounded-grand border border-ligne bg-surface p-[18px] hover:border-ligne-forte"
              >
                <h3 className="text-[1.15rem] leading-tight font-bold">{b.titre}</h3>
                <span className="flex flex-wrap justify-between gap-3 text-[15px] text-gris tabular-nums">
                  <span>
                    Entrées <b className="text-encre">{eur(t.entrees)}</b>
                  </span>
                  <span>
                    Dépenses <b className="text-encre">{eur(t.depenses)}</b>
                  </span>
                  <span>
                    Épargne <b className="text-encre">{eur(t.epargne)}</b>
                  </span>
                </span>
              </Link>
            )
          })}
          {!budgetDe(d, annee) && (
            <div>
              <Bouton
                variante="secondaire"
                taille="petit"
                icone="plus"
                onClick={() => {
                  actions.creerBudget(annee)
                  naviguer(A.budget(annee), { state: { modifier: true } })
                }}
              >
                Créer le budget {annee}
              </Bouton>
            </div>
          )}
        </div>
      </Section>
      {archives.length > 0 && (
        <Section titre="Archives">
          <Groupe liste>
            {archives.map((b) => {
              const t = totauxDeLAnnee(b.annee, d.lignes)
              return (
                <Rang
                  key={b.id}
                  vers={A.budget(b.annee)}
                  debut={<Icone nom="boite" className="size-5 text-gris" />}
                  titre={b.titre}
                  detail={`${eur(t.depenses)} dépensés · ${eur(t.entrees)} d’entrées`}
                  chevron
                />
              )
            })}
          </Groupe>
        </Section>
      )}
      <Section
        titre="Notes"
        lien={{
          onClick: () => naviguer(A.note(actions.nouvelleNote(CATEGORIE_ARGENT).id)),
          texte: 'Nouvelle note',
        }}
      >
        {notes.length ? (
          <Groupe liste>
            {notes.map((n) => (
              <RangNote key={n.id} note={n} />
            ))}
          </Groupe>
        ) : (
          <Groupe>
            <Vide>Aucune note.</Vide>
          </Groupe>
        )}
      </Section>
    </>
  )
}
