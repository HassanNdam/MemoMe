import { formaterJour, type Note } from '@memome/core'
import { useState } from 'react'
import { Link } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { categorieDe, extrait, useDonnees } from '../../appli/donnees.ts'
import { EtiquetteNote, Pastille, PuceCases, PuceEcheance } from '../../ui/Reperes.tsx'
import { Rang } from '../../ui/Surfaces.tsx'
import { cx } from '../../ui/cx.ts'

/**
 * Une note dans une liste : pastille de sa catégorie, titre, date et début du texte, statut.
 * Avec `echeance`, le détail dit la catégorie et la puce montre l'échéance.
 */
export function RangNote({ note, echeance = false }: { note: Note; echeance?: boolean }) {
  const d = useDonnees()
  const cat = categorieDe(d, note)
  const debut = extrait(note)
  const detail = echeance
    ? cat.nom
    : [formaterJour(note.modifieLe.slice(0, 10), d.aujourdhui), debut].filter(Boolean).join(' · ')
  return (
    <Rang
      vers={A.note(note.id)}
      debut={<Pastille couleur={cat.couleur} />}
      titre={note.titre || 'Sans titre'}
      detail={detail}
      fin={
        echeance && note.echeance ? (
          <PuceEcheance
            echeance={note.echeance}
            aujourdhui={d.aujourdhui}
            statut={note.statut}
            court
          />
        ) : (
          <EtiquetteNote note={note} />
        )
      }
      chevron
    />
  )
}

/** Ce que transporte une carte glissée : l'identifiant de sa note. */
export const TYPE_GLISSE = 'application/x-memome-note'

/** Une carte du tableau façon Trello : titre, début du texte, statut, échéance et cases. */
export function CarteNote({ note, glissable = false }: { note: Note; glissable?: boolean }) {
  const d = useDonnees()
  const [glissee, setGlissee] = useState(false)
  const debut = extrait(note)
  const fait = note.statut === 'fait'
  return (
    <Link
      to={A.note(note.id)}
      draggable={glissable}
      onDragStart={
        glissable
          ? (e) => {
              e.dataTransfer.setData(TYPE_GLISSE, note.id)
              e.dataTransfer.effectAllowed = 'move'
              setGlissee(true)
            }
          : undefined
      }
      onDragEnd={glissable ? () => setGlissee(false) : undefined}
      className={cx(
        'grid w-full min-w-0 gap-2 rounded-moyen border border-ligne bg-surface px-3.5 py-3 text-left hover:border-ligne-forte',
        glissable && 'cursor-grab active:cursor-grabbing',
        glissee && 'opacity-50',
      )}
    >
      <strong
        className={cx(
          'text-rang font-semibold [overflow-wrap:anywhere]',
          fait && 'text-gris line-through decoration-ligne-forte',
        )}
      >
        {note.objectif && (
          <span aria-label="Objectif" role="img">
            ★{' '}
          </span>
        )}
        {note.titre || 'Sans titre'}
      </strong>
      {debut && <p className="line-clamp-2 text-[15px] leading-[1.4] text-gris">{debut}</p>}
      <span className="flex flex-wrap gap-1.5">
        <EtiquetteNote note={note} />
        {note.echeance && (
          <PuceEcheance
            echeance={note.echeance}
            aujourdhui={d.aujourdhui}
            statut={note.statut}
            court
          />
        )}
        <PuceCases note={note} />
      </span>
    </Link>
  )
}
