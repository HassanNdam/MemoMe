import {
  CATEGORIE_ARCHIVES,
  ecartEnJours,
  formaterJour,
  STATUTS,
  type Note,
  type Vue,
} from '@memome/core'
import { useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { useBientot } from '../../appli/bientot.ts'
import {
  extrait,
  notesDe,
  parModification,
  trouverCategorie,
  useDonnees,
} from '../../appli/donnees.ts'
import { useOrdi } from '../../appli/ecran.ts'
import { Bouton, BoutonRond } from '../../ui/Bouton.tsx'
import { Segment } from '../../ui/Champs.tsx'
import { Etiquette, EtiquetteNote, Pastille, PuceEcheance } from '../../ui/Reperes.tsx'
import { Groupe, TitreEcran, Vide } from '../../ui/Surfaces.tsx'
import { cx } from '../../ui/cx.ts'
import { Editeur } from '../notes/Editeur.tsx'
import { CarteNote } from '../notes/RangNote.tsx'
import { Introuvable } from '../erreurs/Introuvable.tsx'
import { useModaleCategorie } from './modale-categorie.ts'

function Tableau({ notes }: { notes: Note[] }) {
  return (
    // contain-paint : sans lui, Chrome sur mobile élargit la page à la largeur des colonnes cachées
    // et les onglets du bas sortent de l'écran.
    <div className="-mx-4 grid snap-x snap-mandatory contain-paint ordi:contain-none auto-cols-[84%] grid-flow-col gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 ordi:mx-0 ordi:auto-cols-auto ordi:grid-flow-row ordi:grid-cols-3 ordi:overflow-visible ordi:p-0">
      {STATUTS.map((s) => {
        const colonne = notes
          .filter((n) => n.statut === s.id)
          .toSorted(
            (a, b) =>
              (a.echeance ?? '9999').localeCompare(b.echeance ?? '9999') ||
              b.modifieLe.localeCompare(a.modifieLe),
          )
        return (
          <section
            key={s.id}
            aria-label={`${s.nom} : ${colonne.length}`}
            className="grid min-h-[120px] min-w-0 snap-start content-start gap-2 rounded-grand border border-ligne bg-surface-2 p-2.5"
          >
            <h2 className="flex items-center justify-between px-1 pt-1 pb-0.5 font-sans text-[15px] leading-none font-bold tracking-normal">
              <Etiquette statut={s.id} />
              <span className="font-semibold text-gris" aria-hidden="true">
                {colonne.length}
              </span>
            </h2>
            {colonne.length ? (
              <ul className="grid gap-2">
                {colonne.map((n) => (
                  <li key={n.id}>
                    <CarteNote note={n} />
                  </li>
                ))}
              </ul>
            ) : (
              <Vide className="p-2.5!">Vide</Vide>
            )}
          </section>
        )
      })}
    </div>
  )
}

function Liste({ notes, archives }: { notes: Note[]; archives: boolean }) {
  const d = useDonnees()
  const ordi = useOrdi()
  const [params] = useSearchParams()
  const triees = archives
    ? notes.toSorted((a, b) => b.titre.localeCompare(a.titre))
    : parModification(notes)
  const choisie = triees.find((n) => n.id === params.get('note')) ?? triees[0]

  if (!triees.length) {
    return (
      <Groupe>
        <Vide>Aucune note. Ajoute la première avec « Nouvelle ».</Vide>
      </Groupe>
    )
  }
  return (
    <div className="grid gap-4 ordi:grid-cols-[340px_minmax(0,1fr)] ordi:items-start">
      <Groupe liste>
        {triees.map((n) => {
          const proche =
            n.echeance && n.statut !== 'fait' && ecartEnJours(n.echeance, d.aujourdhui) <= 7
          const loin = n.echeance && n.statut !== 'fait' && !proche
          const quand = loin
            ? `Pour le ${formaterJour(n.echeance as string, d.aujourdhui)}`
            : formaterJour(n.modifieLe.slice(0, 10), d.aujourdhui)
          const debut = extrait(n)
          const estChoisie = ordi && choisie?.id === n.id
          return (
            <Link
              key={n.id}
              // Sur ordinateur, la note s'ouvre à côté ; sur mobile, en plein écran.
              to={ordi ? `?note=${encodeURIComponent(n.id)}` : A.note(n.id)}
              replace={ordi}
              aria-current={estChoisie ? 'true' : undefined}
              className={cx(
                'flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left',
                estChoisie ? 'bg-accent-pale' : 'bg-surface hover:bg-surface-2',
              )}
            >
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-rang font-semibold">
                  {n.titre || 'Sans titre'}
                </strong>
                <small className="block truncate text-petit text-gris">
                  {quand}
                  {debut && ` · ${debut}`}
                </small>
              </span>
              {proche && n.echeance && (
                <PuceEcheance
                  echeance={n.echeance}
                  aujourdhui={d.aujourdhui}
                  statut={n.statut}
                  court
                />
              )}
              {!archives && <EtiquetteNote note={n} />}
            </Link>
          )
        })}
      </Groupe>
      {ordi && choisie && (
        <div className="sticky top-6 hidden rounded-grand border border-ligne bg-surface p-[22px] ordi:block">
          <Editeur key={choisie.id} note={choisie} panneau />
        </div>
      )}
    </div>
  )
}

export function Categorie() {
  const { id = '' } = useParams()
  const d = useDonnees()
  const bientot = useBientot()
  const ouvrirCategorie = useModaleCategorie()
  const categorie = trouverCategorie(d, id)
  // La vue choisie ici vaut pour la visite ; elle sera enregistrée avec la catégorie au sprint 3.
  const [vue, setVue] = useState<Vue | null>(null)

  if (id === 'argent') return <Navigate to={A.argent} replace />
  if (!categorie) return <Introuvable quoi="Cette catégorie n’existe pas, ou plus." />

  const archives = categorie.id === CATEGORIE_ARCHIVES
  const affichee = vue ?? categorie.vue
  const notes = notesDe(d, categorie.id)

  return (
    <>
      <TitreEcran
        avant={<Pastille couleur={categorie.couleur} grande />}
        titre={categorie.nom}
        actions={
          <>
            <Segment<Vue>
              etiquette="Affichage"
              valeur={affichee}
              onChange={setVue}
              options={[
                { valeur: 'liste', texte: 'Liste', icone: 'liste' },
                { valeur: 'tableau', texte: 'Tableau', icone: 'colonnes' },
              ]}
            />
            <BoutonRond
              icone="reglages"
              etiquette="Modifier la catégorie"
              onClick={() => ouvrirCategorie(categorie.id)}
            />
            {!archives && (
              <Bouton taille="petit" icone="plus" onClick={() => bientot('Nouvelle note', 3)}>
                Nouvelle
              </Bouton>
            )}
          </>
        }
      />
      {affichee === 'tableau' ? (
        <Tableau notes={notes} />
      ) : (
        <Liste notes={notes} archives={archives} />
      )}
    </>
  )
}
