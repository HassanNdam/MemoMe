import { useNavigate, useParams } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { useBientot } from '../../appli/bientot.ts'
import { categorieDe, trouverNote, useDonnees } from '../../appli/donnees.ts'
import { Focus } from '../../mise-en-page/Focus.tsx'
import { BoutonRond } from '../../ui/Bouton.tsx'
import { Pastille, Puce } from '../../ui/Reperes.tsx'
import { Editeur } from './Editeur.tsx'

/** Retour à l'écran d'avant ; à l'accueil si la note a été ouverte directement (lien, favori). */
function useRetour() {
  const naviguer = useNavigate()
  return () => (history.state && history.state.idx > 0 ? naviguer(-1) : naviguer(A.accueil))
}

export function EcranNote() {
  const { id = '' } = useParams()
  const d = useDonnees()
  const bientot = useBientot()
  const retour = useRetour()
  const note = trouverNote(d, id)

  if (!note) {
    return (
      <Focus entete={<BoutonRond icone="gauche" etiquette="Retour" onClick={retour} />}>
        <h1 className="text-[1.9rem] leading-tight font-bold">Note introuvable</h1>
        <p className="text-gris">Elle a peut-être été supprimée sur un autre appareil.</p>
      </Focus>
    )
  }
  const cat = categorieDe(d, note)
  return (
    <Focus
      entete={
        <>
          <BoutonRond icone="gauche" etiquette="Retour" onClick={retour} />
          <Puce className="overflow-hidden">
            <Pastille couleur={cat.couleur} />
            <span className="truncate">{cat.nom}</span>
          </Puce>
          <span className="flex-1" />
          {!note.archive && (
            <span className="px-2 text-mini whitespace-nowrap text-gris max-[359px]:hidden">
              Non enregistrée
            </span>
          )}
          {!note.archive && (
            <BoutonRond
              icone="corbeille"
              etiquette="Supprimer la note"
              onClick={() => bientot('Supprimer une note', 3)}
            />
          )}
        </>
      }
    >
      <title>{`${note.titre || 'Nouvelle note'} · MemoMe`}</title>
      <Editeur key={note.id} note={note} />
    </Focus>
  )
}
