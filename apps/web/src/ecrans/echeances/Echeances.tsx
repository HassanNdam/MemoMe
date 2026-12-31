import { PERIODES, regrouperParEcheance } from '@memome/core'
import { useDonnees } from '../../appli/donnees.ts'
import { Groupe, Section, TitreEcran, Vide } from '../../ui/Surfaces.tsx'
import { RangNote } from '../notes/RangNote.tsx'

export function Echeances() {
  const d = useDonnees()
  const groupes = regrouperParEcheance(d.notes, d.aujourdhui)
  const total = PERIODES.reduce((s, p) => s + groupes[p.id].length, 0)
  return (
    <>
      <TitreEcran titre="Échéances" />
      {total === 0 ? (
        <Groupe>
          <Vide>Aucune échéance. Ajoute une date dans une note pour la voir ici.</Vide>
        </Groupe>
      ) : (
        PERIODES.filter((p) => groupes[p.id].length).map((p) => (
          <Section key={p.id} titre={p.nom} droite={groupes[p.id].length}>
            <Groupe liste>
              {groupes[p.id].map((n) => (
                <RangNote key={n.id} note={n} echeance />
              ))}
            </Groupe>
          </Section>
        ))
      )}
    </>
  )
}
