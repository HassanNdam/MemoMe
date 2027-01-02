import { formaterEuros as eur } from '@memome/core'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { COULEURS_GROUPES } from '../../appli/couleurs.ts'
import {
  categorieDe,
  categoriesVisibles,
  notesDe,
  useActions,
  useDonnees,
} from '../../appli/donnees.ts'
import { dateLongue, nomCourtDuMois, nomDuMois, pluriel } from '../../appli/mois.ts'
import { tableauDeBord, type TableauDeBord } from '../../appli/tableau-de-bord.ts'
import { Bouton, LienBouton } from '../../ui/Bouton.tsx'
import { ChampCapture } from '../../ui/Champs.tsx'
import { Icone, type NomIcone } from '../../ui/Icone.tsx'
import { BarreSegmentee, Jauge, Kpi, NoteKpi } from '../../ui/Mesures.tsx'
import { Pastille } from '../../ui/Reperes.tsx'
import { Carte, Groupe, Nombre, Rang, Section, TitreEcran, Vide } from '../../ui/Surfaces.tsx'
import { cx } from '../../ui/cx.ts'
import { useToast } from '../../ui/toast.ts'
import { useModaleCategorie } from '../categories/modale-categorie.ts'
import { LigneSynchro } from '../../mise-en-page/EtatSynchro.tsx'
import { RangNote } from '../notes/RangNote.tsx'

function Indicateurs({ t }: { t: TableauDeBord }) {
  const depasse = t.prevu > 0 && t.depense > t.prevu
  const { afaire, encours, fait, faitsCeMois } = t.statuts
  return (
    <div className="grid grid-cols-2 gap-2.5 ordi:grid-cols-4">
      <Kpi
        libelle={`Dépensé en ${nomDuMois(t.mois)}`}
        valeur={eur(t.depense)}
        ton={t.prevu ? (depasse ? 'rouge' : 'vert') : 'neutre'}
        vers={A.mois(t.mois)}
      >
        {t.prevu > 0 && (
          <Jauge valeur={t.depense} total={t.prevu} ton={depasse ? 'erreur' : 'succes'} />
        )}
        {!t.aBudget ? (
          <NoteKpi>Pas encore de budget {t.mois.slice(0, 4)}</NoteKpi>
        ) : t.prevu === 0 ? (
          <NoteKpi>Aucun montant prévu dans le budget</NoteKpi>
        ) : depasse ? (
          <NoteKpi ton="negatif" icone="alerte">
            {eur(t.depense - t.prevu)} de plus que prévu
          </NoteKpi>
        ) : (
          <NoteKpi ton="positif" icone="ok">
            Il reste {eur(t.prevu - t.depense)} sur {eur(t.prevu)}
          </NoteKpi>
        )}
      </Kpi>
      <Kpi libelle="Projets en cours" valeur={String(encours)} vers={A.echeances}>
        <BarreSegmentee
          libelle={`${afaire} à faire, ${encours} en cours, ${pluriel(fait, 'fait', 'faits')}`}
          segments={[
            { valeur: afaire, classe: 'bg-info' },
            { valeur: encours, classe: 'bg-accent' },
            { valeur: fait, classe: 'bg-succes' },
          ]}
        />
        <span className="flex flex-wrap gap-x-3 gap-y-1 text-mini text-gris" aria-hidden="true">
          <Legende classe="bg-info">{afaire} à faire</Legende>
          <Legende classe="bg-accent">{encours} en cours</Legende>
          <Legende classe="bg-succes">
            {pluriel(fait, 'fait', 'faits')}
            {faitsCeMois > 0 && `, dont ${faitsCeMois} ce mois-ci`}
          </Legende>
        </span>
      </Kpi>
      <Kpi
        libelle="En retard"
        valeur={String(t.retards.length)}
        ton={t.retards.length ? 'rouge' : 'vert'}
        vers={A.echeances}
      >
        {t.retards.length ? (
          <NoteKpi ton="negatif" icone="alerte">
            {t.retards[0].titre}
          </NoteKpi>
        ) : (
          <NoteKpi ton="positif" icone="ok">
            Rien en retard
          </NoteKpi>
        )}
      </Kpi>
      <Kpi
        libelle="Objectifs faits"
        valeur={`${t.objectifs.faits} sur ${t.objectifs.total}`}
        ton="bleu"
        vers={A.objectifs}
      >
        {t.objectifs.total > 0 && (
          <Jauge valeur={t.objectifs.faits} total={t.objectifs.total} ton="info" />
        )}
        <NoteKpi ton="info">
          {t.objectifs.casesFaites} cases cochées sur {t.objectifs.casesTotal}
        </NoteKpi>
      </Kpi>
    </div>
  )
}

const Legende = ({ classe, children }: { classe: string; children: ReactNode }) => (
  <span className="inline-flex items-baseline gap-1.5">
    <i className={cx('size-2 flex-none translate-y-[-1px] rounded-full', classe)} />
    {children}
  </span>
)

function OuPartLArgent({ t }: { t: TableauDeBord }) {
  // Un mois qui commence : pas cinq jauges vides, une phrase.
  if (t.depense === 0) {
    return (
      <Section
        titre={`Où part l’argent en ${nomDuMois(t.mois)}`}
        lien={{ vers: A.mois(t.mois), texte: 'Ajouter une dépense' }}
      >
        <Groupe>
          <Vide>
            Rien de noté en {nomDuMois(t.mois)} pour l’instant. Écris comme dans tes notes :
            Courses:45 ou Taxi:25k.
          </Vide>
        </Groupe>
      </Section>
    )
  }
  return (
    <Section
      titre={`Où part l’argent en ${nomDuMois(t.mois)}`}
      lien={{ vers: A.mois(t.mois), texte: 'Détail' }}
    >
      <Groupe>
        {t.groupes.map((g) => {
          const plus = g.prevu > 0 && g.depense > g.prevu
          return (
            <div key={g.groupe} className="grid gap-1.5 bg-surface px-4 py-3">
              <div className="flex min-w-0 items-baseline justify-between gap-3">
                <strong className="flex min-w-0 items-center gap-2 text-base font-semibold">
                  <Pastille couleur={COULEURS_GROUPES[g.groupe]} />
                  <span className="truncate">{g.nom}</span>
                </strong>
                <b className="font-semibold whitespace-nowrap tabular-nums">{eur(g.depense)}</b>
              </div>
              {g.prevu > 0 ? (
                <Jauge valeur={g.depense} total={g.prevu} ton={plus ? 'erreur' : 'accent'} />
              ) : (
                <Jauge valeur={g.depense} total={t.depense || 1} />
              )}
              {g.prevu > 0 ? (
                plus ? (
                  <NoteKpi ton="negatif" icone="alerte">
                    {eur(g.depense - g.prevu)} au-dessus des {eur(g.prevu)} prévus
                  </NoteKpi>
                ) : (
                  <NoteKpi>sur {eur(g.prevu)} prévus</NoteKpi>
                )
              ) : (
                <NoteKpi>
                  {t.depense ? Math.round((100 * g.depense) / t.depense) : 0} % des dépenses
                </NoteKpi>
              )}
            </div>
          )
        })}
        {t.rythme !== null && (
          <p className="flex items-start gap-1.5 bg-surface px-4 py-2.5 text-sm text-gris">
            <Icone nom="horloge" className="mt-px size-[15px]" />
            <span>
              À ce rythme : {eur(t.rythme)} à la fin de {nomDuMois(t.mois)}
              {t.prevu > 0 && `, pour ${eur(t.prevu)} prévus`}.
            </span>
          </p>
        )}
        {t.grosses.length > 0 && (
          <div className="grid gap-1.5 bg-surface px-4 py-3">
            <span className="text-mini text-gris">Plus grosses dépenses du mois</span>
            {t.grosses.map((l) => (
              <div key={l.id} className="flex min-w-0 items-baseline justify-between gap-3">
                <span className="truncate">{l.libelle}</span>
                <b className="font-semibold whitespace-nowrap tabular-nums">
                  {eur(l.centimes, true)}
                </b>
              </div>
            ))}
          </div>
        )}
      </Groupe>
    </Section>
  )
}

function IconeEtat({ icone, negatif = false }: { icone: NomIcone; negatif?: boolean }) {
  return (
    <span
      className={cx(
        'grid size-8 flex-none place-items-center rounded-full',
        negatif ? 'bg-erreur-pale text-erreur' : 'bg-surface-2 text-gris',
      )}
    >
      <Icone nom={icone} className="size-[18px]" />
    </span>
  )
}

function ADecider({ t }: { t: TableauDeBord }) {
  const d = useDonnees()
  const annee = t.mois.slice(0, 4)
  const quand = (j: string) => {
    const n = Math.round((Date.parse(j) - Date.parse(d.aujourdhui)) / 86_400_000)
    return n === 0 ? 'Aujourd’hui' : n === 1 ? 'Demain' : `Dans ${n} jours`
  }
  const rangs = [
    ...t.retards
      .slice(0, 3)
      .map((n) => (
        <Rang
          key={`r-${n.id}`}
          vers={A.note(n.id)}
          debut={<IconeEtat icone="alerte" negatif />}
          titre={n.titre}
          detail={`En retard de ${pluriel(Math.round((Date.parse(d.aujourdhui) - Date.parse(n.echeance as string)) / 86_400_000), 'jour', 'jours')} · ${categorieDe(d, n).nom}`}
          chevron
        />
      )),
    ...t.semaine
      .slice(0, 3)
      .map((n) => (
        <Rang
          key={`s-${n.id}`}
          vers={A.note(n.id)}
          debut={<IconeEtat icone="horloge" />}
          titre={n.titre}
          detail={`${quand(n.echeance as string)} · ${categorieDe(d, n).nom}`}
          chevron
        />
      )),
    !t.aBudget && (
      <Rang
        key="budget"
        vers={A.budget(Number(annee))}
        debut={<IconeEtat icone="euro" />}
        titre={`Créer le budget ${annee}`}
        detail="Pour suivre tes dépenses face au prévu"
        chevron
      />
    ),
    t.pire && (
      <Rang
        key="pire"
        vers={A.mois(t.mois)}
        debut={<IconeEtat icone="euro" negatif />}
        titre={`${t.pire.nom} : ${eur(t.pire.depense)} pour ${eur(t.pire.prevu)} prévus`}
        detail={`Le groupe qui dépasse le plus en ${nomDuMois(t.mois)}`}
        chevron
      />
    ),
    t.paris.mises > t.paris.gains && (
      <Rang
        key="paris"
        vers={A.chercher('paris')}
        debut={<IconeEtat icone="euro" negatif />}
        titre={`Paris sportifs ${annee} : ${eur(t.paris.mises - t.paris.gains)} perdus`}
        detail={`${eur(t.paris.mises)} misés, ${eur(t.paris.gains)} gagnés`}
        chevron
      />
    ),
    ...t.endormies
      .slice(0, 2)
      .map(({ note, jours }) => (
        <Rang
          key={`e-${note.id}`}
          vers={A.note(note.id)}
          debut={<IconeEtat icone="demi" />}
          titre={note.titre}
          detail={`En cours, pas modifiée depuis ${pluriel(jours, 'jour', 'jours')}`}
          chevron
        />
      )),
  ].filter(Boolean)
  return (
    <Section titre="À décider" lien={{ vers: A.echeances, texte: 'Échéances' }}>
      <Groupe>{rangs.length ? rangs : <Vide>Rien à décider aujourd’hui.</Vide>}</Groupe>
    </Section>
  )
}

function SixMois({ t }: { t: TableauDeBord }) {
  const haut = Math.max(1, ...t.sixMois.map((s) => Math.max(s.depense, s.prevu)))
  const prevu = t.sixMois[5].prevu || t.sixMois.find((s) => s.prevu)?.prevu || 0
  return (
    <Section
      titre="Dépenses des 6 derniers mois"
      lien={{ vers: A.budget(Number(t.mois.slice(0, 4))), texte: 'Mois par mois' }}
    >
      <Carte className="px-4 pt-4 pb-2.5">
        <div className="relative mt-[18px] grid h-[150px] grid-cols-6 items-end border-b border-ligne pr-24">
          {prevu > 0 && (
            <div
              className="pointer-events-none absolute inset-x-0 z-[1] border-t-[1.5px] border-dashed border-gris"
              style={{ bottom: `${(100 * prevu) / haut}%` }}
              aria-hidden="true"
            >
              <span className="absolute right-0 bottom-[3px] w-[92px] text-right text-[12.5px] leading-tight text-gris">
                Prévu {eur(prevu)}
              </span>
            </div>
          )}
          {t.sixMois.map((s) => {
            const libelle = `${nomDuMois(s.mois)} ${s.mois.slice(0, 4)} : ${eur(s.depense)} dépensés${s.prevu ? `, ${eur(s.prevu)} prévus` : ''}`
            return (
              <div
                key={s.mois}
                tabIndex={0}
                role="img"
                aria-label={libelle}
                data-tip={libelle}
                className={cx(
                  'group relative flex h-full flex-col items-center justify-end',
                  'hover:after:absolute hover:after:bottom-[calc(100%+6px)] hover:after:z-[5] hover:after:rounded-lg hover:after:bg-encre hover:after:px-2.5 hover:after:py-[7px] hover:after:text-[13px] hover:after:font-semibold hover:after:whitespace-nowrap hover:after:text-fond hover:after:content-[attr(data-tip)]',
                  'focus-visible:after:absolute focus-visible:after:bottom-[calc(100%+6px)] focus-visible:after:z-[5] focus-visible:after:rounded-lg focus-visible:after:bg-encre focus-visible:after:px-2.5 focus-visible:after:py-[7px] focus-visible:after:text-[13px] focus-visible:after:font-semibold focus-visible:after:whitespace-nowrap focus-visible:after:text-fond focus-visible:after:content-[attr(data-tip)]',
                  'first:after:left-0 last:after:right-0',
                )}
              >
                <span className="mb-1 text-[13px] leading-none font-semibold whitespace-nowrap">
                  {s.courant ? eur(s.depense) : ''}
                </span>
                <i
                  className={cx(
                    'block min-h-0.5 w-[min(24px,60%)] rounded-t',
                    s.courant ? 'bg-accent' : 'bg-ligne-forte',
                  )}
                  style={{ height: `${(100 * s.depense) / haut}%` }}
                />
              </div>
            )
          })}
        </div>
        <div
          className="grid grid-cols-6 pt-1.5 pr-24 text-center text-[13px] text-gris"
          aria-hidden="true"
        >
          {t.sixMois.map((s) => (
            <span key={s.mois}>{nomCourtDuMois(s.mois)}</span>
          ))}
        </div>
      </Carte>
    </Section>
  )
}

export function Accueil() {
  const d = useDonnees()
  const actions = useActions()
  const toast = useToast()
  const naviguer = useNavigate()
  const ouvrirCategorie = useModaleCategorie()
  const [capture, setCapture] = useState('')
  const t = tableauDeBord(d)
  const vide = !d.notes.some((n) => !n.supprimeLe)

  const noter = () => {
    if (!capture.trim()) return
    const note = actions.noter(capture)
    if (!note) {
      toast('Écris quelques mots avant d’enregistrer')
      return
    }
    setCapture('')
    toast(`Ajoutée dans ${categorieDe(d, note).nom}`, {
      texte: 'Ouvrir',
      faire: () => naviguer(A.note(note.id)),
    })
  }

  return (
    <>
      <TitreEcran
        titre="Aujourd’hui"
        sousTitre={dateLongue(d.aujourdhui)}
        actions={
          <>
            <LienBouton
              variante="argent"
              taille="petit"
              icone="euro"
              to={A.mois(t.mois)}
              state={{ saisir: true }}
            >
              Dépense
            </LienBouton>
            <Bouton
              taille="petit"
              icone="plus"
              onClick={() => naviguer(A.note(actions.nouvelleNote().id))}
            >
              Nouvelle note
            </Bouton>
          </>
        }
      />
      {vide && (
        <div className="grid gap-3 rounded-grand bg-accent-pale p-[18px]">
          <h2 className="text-[1.2rem] leading-tight font-bold">
            Tes notes du prototype viendront ici
          </h2>
          <p className="text-base">
            Un export du prototype, puis un import : tes notes, tes catégories et tes budgets
            arrivent sans doublons.
          </p>
          <div>
            <LienBouton to={A.importer()}>Voir l’import</LienBouton>
          </div>
        </div>
      )}
      <ChampCapture
        value={capture}
        onChange={(e) => setCapture(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            noter()
          }
        }}
        placeholder="Noter quelque chose…"
        aria-label="Noter quelque chose"
        aide="Entrée pour enregistrer. #famille pour la catégorie, @15/01 pour l’échéance."
      />
      <Indicateurs t={t} />
      <div className="grid gap-6 large:grid-cols-2 large:items-start">
        <OuPartLArgent t={t} />
        <div className="grid min-w-0 gap-6">
          <ADecider t={t} />
          {t.terminesCeMois.length > 0 && (
            <Section titre={`Terminés en ${nomDuMois(t.mois)}`} droite={t.terminesCeMois.length}>
              <Groupe liste>
                {t.terminesCeMois.slice(0, 5).map((n) => (
                  <RangNote key={n.id} note={n} />
                ))}
              </Groupe>
            </Section>
          )}
          <SixMois t={t} />
        </div>
      </div>
      <div className="grid gap-6 large:grid-cols-2 large:items-start">
        <Section titre="Catégories" lien={{ vers: A.categories, texte: 'Modifier' }}>
          <Groupe>
            {categoriesVisibles(d).map((c) => (
              <Rang
                key={c.id}
                vers={A.categorie(c.id)}
                debut={<Pastille couleur={c.couleur} />}
                titre={c.nom}
                fin={<Nombre>{notesDe(d, c.id).length}</Nombre>}
                chevron
              />
            ))}
            <Rang
              onClick={() => ouvrirCategorie(null)}
              debut={<Icone nom="plus" className="size-5 text-gris" />}
              titre={<span className="font-medium text-gris">Nouvelle catégorie</span>}
            />
          </Groupe>
        </Section>
        <Section titre="Modifiées récemment">
          {t.recentes.length ? (
            <Groupe liste>
              {t.recentes.map((n) => (
                <RangNote key={n.id} note={n} />
              ))}
            </Groupe>
          ) : (
            <Groupe>
              <Vide>Aucune note pour l’instant.</Vide>
            </Groupe>
          )}
        </Section>
      </div>
      <LigneSynchro />
    </>
  )
}
