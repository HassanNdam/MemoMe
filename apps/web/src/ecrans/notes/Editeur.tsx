import {
  CATEGORIE_ARCHIVES,
  changerStatut,
  estVide,
  formaterJour,
  modifierNote,
  momentDe,
  STATUTS,
  type ChangementsNote,
  type Note,
  type Statut,
} from '@memome/core'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useCompte, useEtatSynchro } from '../../appli/compte.ts'
import { categorieDe, categoriesVisibles, useActions, useDonnees } from '../../appli/donnees.ts'
import { BoutonRond } from '../../ui/Bouton.tsx'
import { Champ, ChampListe, Segment, ZoneTexte } from '../../ui/Champs.tsx'
import { Icone } from '../../ui/Icone.tsx'
import { EtiquetteNote } from '../../ui/Reperes.tsx'
import { cx } from '../../ui/cx.ts'
import { useJeterNote } from './jeter.ts'

/* Les champs sans bord (titre, texte, cases) montrent leur focus par un trait dessous. */
const SANS_BORD =
  'w-full overflow-hidden border-0 bg-transparent p-0 text-encre focus:shadow-[0_2px_0_var(--ligne-forte)]'

/** Le temps sans frappe au bout duquel le texte s'enregistre. */
const DELAI_FRAPPE = 500

/**
 * Garde la note à l'écran et l'enregistre : le texte une demi-seconde après la dernière touche,
 * les choix (statut, étoile, échéance, catégorie, cases) tout de suite. Ce qui reste à
 * enregistrer part aussi quand on quitte la note, l'onglet ou l'appli.
 */
function useNoteEnregistree(initiale: Note) {
  const actions = useActions()
  const [note, setNote] = useState(initiale)
  const [enCours, setEnCours] = useState(false)
  const derniere = useRef(initiale)
  const aEnregistrer = useRef(false)
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined)

  const vider = useCallback(() => {
    clearTimeout(minuteur.current)
    if (!aEnregistrer.current) return
    aEnregistrer.current = false
    actions.enregistrerNote(derniere.current)
    setEnCours(false)
  }, [actions])

  const changer = (suivante: Note, attendre = false) => {
    derniere.current = suivante
    aEnregistrer.current = true
    setNote(suivante)
    if (!attendre) return vider()
    setEnCours(true)
    clearTimeout(minuteur.current)
    minuteur.current = setTimeout(vider, DELAI_FRAPPE)
  }

  const id = initiale.id
  useEffect(() => {
    actions.ouvrirNote(id)
    const cachee = () => document.visibilityState === 'hidden' && vider()
    document.addEventListener('visibilitychange', cachee)
    addEventListener('pagehide', vider)
    return () => {
      document.removeEventListener('visibilitychange', cachee)
      removeEventListener('pagehide', vider)
      vider()
      actions.quitterNote(id)
    }
  }, [actions, id, vider])

  return {
    note,
    enCours,
    /** Un changement tapé au clavier : il attend la fin de la frappe. */
    taper: (c: ChangementsNote) => changer(modifierNote(derniere.current, c, momentDe()), true),
    /** Un choix : il s'enregistre tout de suite. */
    choisir: (c: ChangementsNote) => changer(modifierNote(derniere.current, c, momentDe())),
    choisirStatut: (s: Statut) => changer(changerStatut(derniere.current, s, momentDe())),
  }
}

/**
 * L'éditeur d'une note : titre, statut, étoile, échéance, catégorie, texte et cases à cocher.
 * Tout s'enregistre seul pendant la frappe : pas de bouton Enregistrer.
 */
export function Editeur({ note: initiale, panneau = false }: { note: Note; panneau?: boolean }) {
  const d = useDonnees()
  const { session } = useCompte()
  const synchro = useEtatSynchro()
  const jeter = useJeterNote()
  const { note, enCours, taper, choisir, choisirStatut } = useNoteEnregistree(initiale)
  const [nouvelleCase, setNouvelleCase] = useState('')
  const id = useId()
  const cat = categorieDe(d, note)

  // Plein écran, le titre de la note est celui de la page ; à côté d'une liste, il vient sous celui de la catégorie.
  const Titre = panneau ? 'h2' : 'h1'

  if (note.archive) {
    return (
      <article className="grid gap-4" aria-labelledby={`${id}-titre`}>
        <Titre
          id={`${id}-titre`}
          className="font-titre text-[1.75rem] leading-[1.2] font-bold tracking-[-0.015em]"
        >
          {note.titre}
        </Titre>
        <div className="flex flex-wrap items-center gap-2 text-petit text-gris">
          <EtiquetteNote note={note} />
          <span>Lecture seule</span>
        </div>
        <div className="text-base leading-[1.55] whitespace-pre-wrap [overflow-wrap:anywhere]">
          {note.texte}
        </div>
        <p className="border-t border-ligne pt-3 text-mini text-gris">
          Importée le {formaterJour(note.creeLe.slice(0, 10), '0000-01-01')}
          {note.sources.length > 0 && ` · Source : ${note.sources.join(', ')}`}
        </p>
      </article>
    )
  }

  const changerCase = (i: number, c: Partial<Note['cases'][number]>) =>
    note.cases.map((k, j) => (j === i ? { ...k, ...c } : k))

  return (
    <article className="grid gap-4" aria-label={note.titre || 'Nouvelle note'}>
      <Titre className="sr-only">{note.titre || 'Nouvelle note'}</Titre>
      <ZoneTexte
        rows={1}
        value={note.titre}
        onChange={(e) => taper({ titre: e.target.value })}
        placeholder="Titre"
        aria-label="Titre"
        // Une note neuve s'ouvre prête à écrire.
        autoFocus={estVide(initiale)}
        className={cx(
          SANS_BORD,
          'min-h-[1.2em] font-titre text-[1.75rem] leading-[1.2] font-bold tracking-[-0.015em]',
        )}
      />
      <div className="flex flex-wrap items-center gap-2 text-petit text-gris">
        <Segment<Statut>
          etiquette="Statut"
          style="statut"
          valeur={note.statut}
          onChange={choisirStatut}
          options={STATUTS.map((s) => ({ valeur: s.id, texte: s.nom }))}
        />
        <button
          type="button"
          aria-pressed={note.objectif}
          aria-label="Objectif de l’année"
          title="Objectif de l’année"
          onClick={() => choisir({ objectif: !note.objectif })}
          className={cx(
            'inline-grid size-11 place-items-center rounded-full hover:bg-surface-2',
            note.objectif ? 'text-accent-texte [&_path]:fill-accent' : 'text-encre',
          )}
        >
          <Icone nom="etoile" className="size-[22px]" />
        </button>
        <span className="flex-1" />
        {!estVide(note) && (
          <span className="px-1 text-mini whitespace-nowrap" data-enregistrement>
            {enCours
              ? 'Enregistrement…'
              : d.demo
                ? 'Exemple, non enregistré'
                : session && synchro.phase !== 'a-jour'
                  ? 'Enregistré sur cet appareil'
                  : 'Enregistré'}
          </span>
        )}
        {panneau && (
          <BoutonRond
            icone="corbeille"
            etiquette="Supprimer la note"
            onClick={() => jeter(note.id)}
          />
        )}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Champ
          libelle="Échéance"
          type="date"
          compact
          value={note.echeance ?? ''}
          onChange={(e) => choisir({ echeance: e.target.value || null })}
        />
        <ChampListe
          libelle="Catégorie"
          compact
          value={note.categorieId}
          onChange={(e) => choisir({ categorieId: e.target.value })}
        >
          {categoriesVisibles(d)
            .filter((c) => c.id !== CATEGORIE_ARCHIVES)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
        </ChampListe>
      </div>
      <ZoneTexte
        value={note.texte}
        onChange={(e) => taper({ texte: e.target.value })}
        placeholder="Écris ici…"
        aria-label="Texte de la note"
        className={cx(SANS_BORD, 'min-h-[4.5em] text-note')}
      />
      <ul className="grid gap-0.5" aria-label="Cases à cocher">
        {note.cases.map((c, i) => (
          <li key={i} className="flex min-h-11 items-center gap-2.5">
            <input
              type="checkbox"
              checked={c.faite}
              aria-label={`Fait : ${c.texte}`}
              onChange={() => choisir({ cases: changerCase(i, { faite: !c.faite }) })}
              className="m-0 size-[22px] flex-none accent-encre"
            />
            <ZoneTexte
              rows={1}
              value={c.texte}
              aria-label={`Case ${i + 1}`}
              onChange={(e) => taper({ cases: changerCase(i, { texte: e.target.value }) })}
              className={cx(
                SANS_BORD,
                'min-h-[1.35em] min-w-0 flex-1 overflow-hidden py-2! text-rang leading-[1.35]',
                c.faite && 'text-gris line-through',
              )}
            />
            <BoutonRond
              icone="croix"
              etiquette={`Retirer la case ${i + 1}`}
              className="size-9! text-gris! [&_svg]:size-[18px]!"
              onClick={() => choisir({ cases: note.cases.filter((_, j) => j !== i) })}
            />
          </li>
        ))}
        <li>
          <label className="flex min-h-11 items-center gap-2.5">
            <Icone nom="plus" className="size-[22px] text-gris" />
            <input
              type="text"
              value={nouvelleCase}
              onChange={(e) => setNouvelleCase(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing || !nouvelleCase.trim()) return
                e.preventDefault()
                choisir({ cases: [...note.cases, { texte: nouvelleCase.trim(), faite: false }] })
                setNouvelleCase('')
              }}
              placeholder="Ajouter une case à cocher"
              enterKeyHint="done"
              className="min-w-0 flex-1 border-0 border-b border-dashed border-ligne-forte bg-transparent py-2 text-rang leading-[1.35] focus:border-encre"
            />
          </label>
        </li>
      </ul>
      <p className="border-t border-ligne pt-3 text-mini text-gris">
        Créée le {formaterJour(note.creeLe.slice(0, 10), '0000-01-01')} · modifiée le{' '}
        {formaterJour(note.modifieLe.slice(0, 10), '0000-01-01')}
        {note.sources.length > 0 && ` · Fusion de : ${note.sources.join(', ')}`}
        <br />
        <span style={{ color: cat.couleur }} aria-hidden="true">
          ●
        </span>{' '}
        {cat.nom}
      </p>
    </article>
  )
}
