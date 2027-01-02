import {
  CATEGORIE_ARCHIVES,
  ecartEnJours,
  formaterJour,
  STATUTS,
  type Note,
  type Statut,
  type Vue,
} from '@memome/core'
import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { A } from '../../appli/adresses.ts'
import {
  extrait,
  notesDe,
  parModification,
  trouverCategorie,
  useActions,
  useDonnees,
} from '../../appli/donnees.ts'
import { useOrdi } from '../../appli/ecran.ts'
import { Bouton } from '../../ui/Bouton.tsx'
import { Segment } from '../../ui/Champs.tsx'
import { Etiquette, EtiquetteNote, Pastille, PuceEcheance } from '../../ui/Reperes.tsx'
import { Groupe, TitreEcran, Vide } from '../../ui/Surfaces.tsx'
import { cx } from '../../ui/cx.ts'
import { Editeur } from '../notes/Editeur.tsx'
import { CarteNote, TYPE_GLISSE } from '../notes/RangNote.tsx'
import { Introuvable } from '../erreurs/Introuvable.tsx'
import { useModaleCategorie } from './modale-categorie.ts'
import { NomCategorie } from './NomCategorie.tsx'

/**
 * Les colonnes À faire, En cours, Fait. Sur ordinateur, on glisse une carte d'une colonne à
 * l'autre ; partout, le statut se change aussi dans la note (sans glisser, au clavier ou au doigt).
 */
function Tableau({ notes, archives }: { notes: Note[]; archives: boolean }) {
  const actions = useActions()
  const ordi = useOrdi()
  const [survol, setSurvol] = useState<Statut | null>(null)
  const glisser = ordi && !archives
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
            data-statut={s.id}
            className={cx(
              'grid min-h-[120px] min-w-0 snap-start content-start gap-2 rounded-grand border border-ligne bg-surface-2 p-2.5',
              survol === s.id && 'border-accent bg-accent-pale outline-2 outline-accent',
            )}
            {...(glisser && {
              onDragOver: (e) => {
                if (!e.dataTransfer.types.includes(TYPE_GLISSE)) return
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                setSurvol(s.id)
              },
              onDragLeave: (e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSurvol(null)
              },
              onDrop: (e) => {
                const id = e.dataTransfer.getData(TYPE_GLISSE)
                setSurvol(null)
                if (!id) return
                e.preventDefault()
                actions.changerStatut(id, s.id)
              },
              onDragEnd: () => setSurvol(null),
            })}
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
                    <CarteNote note={n} glissable={glisser} />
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

/** Les notes l'une sous l'autre ; sur ordinateur, la note choisie s'ouvre à côté. */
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
  const actions = useActions()
  const ordi = useOrdi()
  const naviguer = useNavigate()
  const [, setParams] = useSearchParams()
  const ouvrirCategorie = useModaleCategorie()
  const categorie = trouverCategorie(d, id)

  if (id === 'argent') return <Navigate to={A.argent} replace />
  if (!categorie) return <Introuvable quoi="Cette catégorie n’existe pas, ou plus." />

  const archives = categorie.id === CATEGORIE_ARCHIVES
  // L'affichage choisi ici devient celui de la catégorie, sur cet appareil et, au sprint 5, partout.
  const affichee = categorie.vue
  const notes = notesDe(d, categorie.id)

  const nouvelle = () => {
    const note = actions.nouvelleNote(categorie.id)
    // En liste sur ordinateur, la note neuve s'ouvre à côté ; sinon, en plein écran.
    if (ordi && affichee === 'liste') setParams({ note: note.id }, { replace: true })
    else naviguer(A.note(note.id))
  }

  return (
    <>
      <TitreEcran
        avant={<Pastille couleur={categorie.couleur} grande />}
        titre={categorie.nom}
        // Le nom se change au clic, comme le titre d'une note (la fenêtre « Modifier » reste).
        champ={<NomCategorie key={categorie.id} categorie={categorie} />}
        actions={
          <>
            <Segment<Vue>
              etiquette="Affichage"
              valeur={affichee}
              onChange={(vue) => actions.changerVue(categorie.id, vue)}
              options={[
                { valeur: 'liste', texte: 'Liste', icone: 'liste' },
                { valeur: 'tableau', texte: 'Tableau', icone: 'colonnes' },
              ]}
            />
            <Bouton
              variante="secondaire"
              taille="petit"
              icone="reglages"
              aria-label="Modifier la catégorie"
              onClick={() => ouvrirCategorie(categorie.id)}
            >
              Modifier
            </Bouton>
            {!archives && (
              <Bouton taille="petit" icone="plus" onClick={nouvelle}>
                Nouvelle
              </Bouton>
            )}
          </>
        }
      />
      {affichee === 'tableau' ? (
        <Tableau notes={notes} archives={archives} />
      ) : (
        <Liste notes={notes} archives={archives} />
      )}
    </>
  )
}
