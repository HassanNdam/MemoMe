import { progression } from '@memome/core'
import { A } from '../../appli/adresses.ts'
import { categorieDe, notesVivantes, useDonnees } from '../../appli/donnees.ts'
import { Barre } from '../../ui/Mesures.tsx'
import { EtiquetteNote, Pastille, PuceEcheance } from '../../ui/Reperes.tsx'
import { Explication, Groupe, Rang, TitreEcran, Vide } from '../../ui/Surfaces.tsx'

export function Objectifs() {
  const d = useDonnees()
  const objectifs = notesVivantes(d)
    .filter((n) => n.objectif)
    .toSorted(
      (a, b) =>
        Number(a.statut === 'fait') - Number(b.statut === 'fait') ||
        (a.echeance ?? '9999').localeCompare(b.echeance ?? '9999'),
    )
  const faits = objectifs.filter((n) => n.statut === 'fait').length
  return (
    <>
      <TitreEcran titre="Objectifs" />
      <Explication>
        Les notes marquées d’une étoile. {faits} sur {objectifs.length} faits.
      </Explication>
      <Groupe liste={objectifs.length > 0}>
        {objectifs.length ? (
          objectifs.map((n) => {
            const p = progression(n)
            const cat = categorieDe(d, n)
            return (
              <Rang
                key={n.id}
                vers={A.note(n.id)}
                debut={<Pastille couleur={cat.couleur} />}
                titre={n.titre}
                detail={`${cat.nom}${p ? ` · ${p.faites} sur ${p.total}` : ''}`}
                fin={
                  <>
                    {n.echeance && (
                      <PuceEcheance
                        echeance={n.echeance}
                        aujourdhui={d.aujourdhui}
                        statut={n.statut}
                        court
                      />
                    )}
                    <EtiquetteNote note={n} />
                  </>
                }
                dessous={p && <Barre valeur={p.faites} total={p.total} />}
              />
            )
          })
        ) : (
          <Vide>Touche l’étoile dans une note pour en faire un objectif.</Vide>
        )}
      </Groupe>
    </>
  )
}
