import { DUREE_CORBEILLE_JOURS, ecartEnJours, formaterJour, jourDe, type Note } from '@memome/core'
import { useNavigate } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { categorieDe, useActions, useDonnees } from '../../appli/donnees.ts'
import { pluriel } from '../../appli/mois.ts'
import { Bouton } from '../../ui/Bouton.tsx'
import { Pastille } from '../../ui/Reperes.tsx'
import { Explication, Groupe, Rang, TitreEcran, Vide } from '../../ui/Surfaces.tsx'
import { useToast } from '../../ui/toast.ts'

/** Les notes supprimées, gardées 30 jours (ADR-0005) : on peut encore les remettre. */
export function Corbeille() {
  const d = useDonnees()
  const actions = useActions()
  const toast = useToast()
  const naviguer = useNavigate()
  const jetees = d.notes
    .filter((n): n is Note & { supprimeLe: string } => n.supprimeLe !== null)
    .toSorted((a, b) => b.supprimeLe.localeCompare(a.supprimeLe))

  return (
    <>
      <TitreEcran titre="Corbeille" />
      <Explication>
        Les notes supprimées restent ici {DUREE_CORBEILLE_JOURS} jours, puis elles sont effacées
        pour de bon.
      </Explication>
      {jetees.length ? (
        <Groupe liste>
          {jetees.map((n) => {
            const cat = categorieDe(d, n)
            const le = jourDe(new Date(n.supprimeLe))
            const reste = Math.max(1, DUREE_CORBEILLE_JOURS - ecartEnJours(d.aujourdhui, le))
            return (
              <Rang
                key={n.id}
                debut={<Pastille couleur={cat.couleur} />}
                titre={n.titre || 'Sans titre'}
                detailLibre
                detail={`${cat.nom} · supprimée le ${formaterJour(le, d.aujourdhui)} · effacée dans ${pluriel(reste, 'jour', 'jours')}`}
                fin={
                  <Bouton
                    variante="secondaire"
                    taille="petit"
                    aria-label={`Restaurer « ${n.titre || 'Sans titre'} »`}
                    onClick={() => {
                      actions.restaurerNote(n.id)
                      toast('Note restaurée', {
                        texte: 'Ouvrir',
                        faire: () => naviguer(A.note(n.id)),
                      })
                    }}
                  >
                    Restaurer
                  </Bouton>
                }
              />
            )
          })}
        </Groupe>
      ) : (
        <Groupe>
          <Vide>La corbeille est vide.</Vide>
        </Groupe>
      )}
    </>
  )
}
