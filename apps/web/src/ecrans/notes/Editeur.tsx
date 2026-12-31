import { formaterJour, STATUTS, type Note, type Statut } from '@memome/core'
import { useId, useState } from 'react'
import { useBientot } from '../../appli/bientot.ts'
import { categorieDe, categoriesVisibles, useDonnees } from '../../appli/donnees.ts'
import { BoutonRond } from '../../ui/Bouton.tsx'
import { Champ, ChampListe, Segment, ZoneTexte } from '../../ui/Champs.tsx'
import { Icone } from '../../ui/Icone.tsx'
import { EtiquetteNote } from '../../ui/Reperes.tsx'
import { cx } from '../../ui/cx.ts'

/* Les champs sans bord (titre, texte, cases) montrent leur focus par un trait dessous. */
const SANS_BORD =
  'w-full overflow-hidden border-0 bg-transparent p-0 text-encre focus:shadow-[0_2px_0_var(--ligne-forte)]'

/**
 * L'éditeur d'une note : titre, statut, étoile, échéance, catégorie, texte et cases à cocher.
 * Sprint 2 : les changements restent à l'écran ; ils s'enregistrent au sprint 3 (s3-5).
 */
export function Editeur({ note: initiale, panneau = false }: { note: Note; panneau?: boolean }) {
  const d = useDonnees()
  const bientot = useBientot()
  const [note, setNote] = useState(initiale)
  const [nouvelleCase, setNouvelleCase] = useState('')
  const id = useId()
  const cat = categorieDe(d, note)
  const changer = (c: Partial<Note>) => setNote((n) => ({ ...n, ...c }))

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

  return (
    <article className="grid gap-4" aria-label={note.titre || 'Nouvelle note'}>
      <Titre className="sr-only">{note.titre || 'Nouvelle note'}</Titre>
      <ZoneTexte
        rows={1}
        value={note.titre}
        onChange={(e) => changer({ titre: e.target.value })}
        placeholder="Titre"
        aria-label="Titre"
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
          onChange={(statut) => changer({ statut })}
          options={STATUTS.map((s) => ({ valeur: s.id, texte: s.nom }))}
        />
        <button
          type="button"
          aria-pressed={note.objectif}
          aria-label="Objectif de l’année"
          title="Objectif de l’année"
          onClick={() => changer({ objectif: !note.objectif })}
          className={cx(
            'inline-grid size-11 place-items-center rounded-full hover:bg-surface-2',
            note.objectif ? 'text-accent-texte [&_path]:fill-accent' : 'text-encre',
          )}
        >
          <Icone nom="etoile" className="size-[22px]" />
        </button>
        {panneau && (
          <>
            <span className="flex-1" />
            <BoutonRond
              icone="corbeille"
              etiquette="Supprimer la note"
              onClick={() => bientot('Supprimer une note', 3)}
            />
          </>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Champ
          libelle="Échéance"
          type="date"
          compact
          value={note.echeance ?? ''}
          onChange={(e) => changer({ echeance: e.target.value || null })}
        />
        <ChampListe
          libelle="Catégorie"
          compact
          value={note.categorieId}
          onChange={(e) => changer({ categorieId: e.target.value })}
        >
          {categoriesVisibles(d)
            .filter((c) => c.id !== 'archives')
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
        </ChampListe>
      </div>
      <ZoneTexte
        value={note.texte}
        onChange={(e) => changer({ texte: e.target.value })}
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
              onChange={() =>
                changer({
                  cases: note.cases.map((k, j) => (j === i ? { ...k, faite: !k.faite } : k)),
                })
              }
              className="m-0 size-[22px] flex-none accent-encre"
            />
            <ZoneTexte
              rows={1}
              value={c.texte}
              aria-label={`Case ${i + 1}`}
              onChange={(e) =>
                changer({
                  cases: note.cases.map((k, j) => (j === i ? { ...k, texte: e.target.value } : k)),
                })
              }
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
              onClick={() => changer({ cases: note.cases.filter((_, j) => j !== i) })}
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
                if (e.key !== 'Enter' || !nouvelleCase.trim()) return
                e.preventDefault()
                changer({ cases: [...note.cases, { texte: nouvelleCase.trim(), faite: false }] })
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
