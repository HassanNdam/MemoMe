import { formaterEuros as eur, normaliser, type LigneBudget } from '@memome/core'
import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { nomClassement } from '../../appli/classements.ts'
import { useDonnees } from '../../appli/donnees.ts'
import { nomDuMois, pluriel } from '../../appli/mois.ts'
import { Bouton } from '../../ui/Bouton.tsx'
import { CLASSES_ENTREE } from '../../ui/Champs.tsx'
import { Groupe, Rang, Section, TitreEcran, Vide } from '../../ui/Surfaces.tsx'
import { RangNote } from '../notes/RangNote.tsx'

/** On montre les 40 premiers résultats, puis tout sur demande. */
const PREMIERS = 40

/** Ce qui a été dépensé chaque année pour ce qu'on cherche, de la plus récente à la plus ancienne. */
function depenseParAnnee(lignes: readonly LigneBudget[]): [string, number][] {
  const parAnnee = new Map<string, number>()
  for (const l of lignes) {
    if (l.genre !== 'depense') continue
    const a = l.mois.slice(0, 4)
    parAnnee.set(a, (parAnnee.get(a) ?? 0) + l.centimes)
  }
  return [...parAnnee].toSorted((a, b) => b[0].localeCompare(a[0]))
}

/** Une liste coupée aux premiers résultats, avec le bouton qui montre le reste. */
function Liste<T>({
  elements,
  rendu,
  quoi,
}: {
  elements: readonly T[]
  rendu: (e: T) => ReactNode
  quoi: [string, string]
}) {
  const [tout, setTout] = useState(false)
  const visibles = tout ? elements : elements.slice(0, PREMIERS)
  const reste = elements.length - visibles.length
  return (
    <div className="grid gap-2">
      <Groupe liste>{visibles.map(rendu)}</Groupe>
      {reste > 0 && (
        <div>
          <Bouton variante="secondaire" taille="petit" onClick={() => setTout(true)}>
            Afficher {reste > 1 ? `les ${pluriel(reste, ...quoi)} de plus` : `1 ${quoi[0]} de plus`}
          </Bouton>
        </div>
      )}
    </div>
  )
}

/**
 * Chercher dans les notes et les lignes de budget, sur l'appareil, sans serveur.
 * Le mot cherché est dans l'adresse (?q=) : on peut y revenir avec le bouton Retour.
 */
export function Chercher() {
  const d = useDonnees()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const cle = normaliser(q.trim())

  const notes =
    cle.length < 2
      ? []
      : d.notes.filter(
          (n) =>
            !n.supprimeLe &&
            normaliser([n.titre, n.texte, ...n.cases.map((c) => c.texte)].join(' ')).includes(cle),
        )
  const lignes =
    cle.length < 2
      ? []
      : d.lignes
          .filter((l) => !l.supprimeLe && normaliser(l.libelle).includes(cle))
          .toSorted((a, b) => b.mois.localeCompare(a.mois) || a.ordre - b.ordre)
  const depense = lignes.reduce((s, l) => s + (l.genre === 'depense' ? l.centimes : 0), 0)
  const annees = depenseParAnnee(lignes)

  return (
    <>
      <TitreEcran titre="Chercher" />
      <input
        type="search"
        value={q}
        onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
        placeholder="Titre, texte, case, dépense…"
        aria-label="Chercher"
        autoComplete="off"
        enterKeyHint="search"
        className={CLASSES_ENTREE}
      />
      <div aria-live="polite" className="grid gap-5">
        {cle.length < 2 ? (
          <Vide>Tape au moins deux lettres.</Vide>
        ) : !notes.length && !lignes.length ? (
          <Vide>Rien trouvé pour « {q} ».</Vide>
        ) : (
          <>
            {notes.length > 0 && (
              <Section titre="Notes" droite={notes.length}>
                <Liste
                  key={cle}
                  elements={notes}
                  quoi={['note', 'notes']}
                  rendu={(n) => <RangNote key={n.id} note={n} />}
                />
              </Section>
            )}
            {lignes.length > 0 && (
              <Section
                titre="Lignes de budget"
                droite={`${lignes.length} · ${eur(depense)} dépensés`}
              >
                {annees.length > 1 && (
                  <p className="mb-2.5 flex flex-wrap gap-x-4 gap-y-1 text-base text-gris tabular-nums">
                    {annees.map(([a, c]) => (
                      <span key={a}>
                        {a} : <b className="font-semibold text-encre">{eur(c)}</b>
                      </span>
                    ))}
                  </p>
                )}
                <Liste
                  key={cle}
                  elements={lignes}
                  quoi={['ligne', 'lignes']}
                  rendu={(l) => (
                    <Rang
                      key={l.id}
                      vers={A.mois(l.mois)}
                      titre={<span className="font-medium">{l.libelle}</span>}
                      detail={`${nomDuMois(l.mois)} ${l.mois.slice(0, 4)} · ${nomClassement(l)}`}
                      fin={
                        <b className="font-semibold whitespace-nowrap tabular-nums">
                          {eur(l.centimes, true)}
                        </b>
                      }
                      className="min-h-[50px]! py-2.5"
                    />
                  )}
                />
              </Section>
            )}
          </>
        )}
      </div>
    </>
  )
}
