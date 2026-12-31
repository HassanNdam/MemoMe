import {
  formaterEuros as eur,
  GROUPES_DEPENSES,
  NOM_EPARGNE,
  TYPES_ENTREES,
  type LigneBudget,
} from '@memome/core'
import { useSearchParams } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { useDonnees } from '../../appli/donnees.ts'
import { nomDuMois } from '../../appli/mois.ts'
import { CLASSES_ENTREE } from '../../ui/Champs.tsx'
import { Groupe, Rang, Section, TitreEcran, Vide } from '../../ui/Surfaces.tsx'
import { RangNote } from '../notes/RangNote.tsx'

const normaliser = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

const classement = (l: LigneBudget) =>
  l.genre === 'entree'
    ? TYPES_ENTREES[l.groupe]
    : l.genre === 'epargne'
      ? NOM_EPARGNE
      : l.genre === 'mouvement'
        ? 'Mouvement'
        : GROUPES_DEPENSES[l.groupe]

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
          .toSorted((a, b) => b.mois.localeCompare(a.mois))
  const depense = lignes.reduce((s, l) => s + (l.genre === 'depense' ? l.centimes : 0), 0)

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
                <Groupe liste>
                  {notes.slice(0, 40).map((n) => (
                    <RangNote key={n.id} note={n} />
                  ))}
                </Groupe>
              </Section>
            )}
            {lignes.length > 0 && (
              <Section
                titre="Lignes de budget"
                droite={`${lignes.length} · ${eur(depense)} dépensés`}
              >
                <Groupe liste>
                  {lignes.slice(0, 40).map((l) => (
                    <Rang
                      key={l.id}
                      vers={A.mois(l.mois)}
                      titre={<span className="font-medium">{l.libelle}</span>}
                      detail={`${nomDuMois(l.mois)} ${l.mois.slice(0, 4)} · ${classement(l)}`}
                      fin={
                        <b className="font-semibold whitespace-nowrap tabular-nums">
                          {eur(l.centimes, true)}
                        </b>
                      }
                      className="min-h-[50px]! py-2.5"
                    />
                  ))}
                </Groupe>
              </Section>
            )}
          </>
        )}
      </div>
    </>
  )
}
