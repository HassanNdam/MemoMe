import {
  formaterEuros as eur,
  formaterFcfa,
  GROUPES_DEPENSES,
  moisPrecedent,
  moisSuivant,
  NOM_EPARGNE,
  NOM_MOUVEMENT,
  totauxDuMois,
  type CleMois,
  type LigneBudget,
  type Rubrique,
} from '@memome/core'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useParams } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { COULEURS_GROUPES } from '../../appli/couleurs.ts'
import { anneeArchivee, budgetDe, lignesDu, useActions, useDonnees } from '../../appli/donnees.ts'
import { NomDuMois, nomDuMois, pluriel } from '../../appli/mois.ts'
import type { ResultatSaisie } from '../../appli/stockage/magasin.ts'
import { Bouton, LienRond } from '../../ui/Bouton.tsx'
import { Segment, ZoneTexte } from '../../ui/Champs.tsx'
import { Icone } from '../../ui/Icone.tsx'
import { Chiffre, GrilleChiffres } from '../../ui/Mesures.tsx'
import { Pastille } from '../../ui/Reperes.tsx'
import { Explication, Groupe, Vide } from '../../ui/Surfaces.tsx'
import { useToast } from '../../ui/toast.ts'
import { Introuvable } from '../erreurs/Introuvable.tsx'
import { ModaleLigne } from './ModaleLigne.tsx'

type Type = '' | Rubrique

/** « janvier », « janvier et février », « janvier, février et mars » */
function listeDeMois(mois: CleMois[]): string {
  const noms = mois.map(nomDuMois)
  return noms.length < 2 ? noms.join('') : `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}`
}

/** Ce que dit le petit message après un ajout. */
function messageAjout(r: ResultatSaisie, cle: CleMois): string {
  const n = r.ajoutees.length
  const k = r.nonComprises.length
  if (!n) {
    return k
      ? 'Pas compris : écris un libellé et un montant, par exemple Courses:45'
      : 'Rien à ajouter'
  }
  const mois = [...new Set(r.ajoutees.map((l) => l.mois))].toSorted()
  const ou = mois.length === 1 && mois[0] === cle ? '' : ` en ${listeDeMois(mois)}`
  const ajout = `${pluriel(n, 'ligne ajoutée', 'lignes ajoutées')}${ou}`
  return k ? `${ajout}, ${pluriel(k, 'non comprise', 'non comprises')}` : ajout
}

function Bloc({
  titre,
  lignes,
  couleur,
  droite,
  onCorriger,
}: {
  titre: string
  lignes: LigneBudget[]
  couleur?: string
  droite: string
  /** Absent pour une année archivée : les lignes se lisent seulement. */
  onCorriger?: (id: string) => void
}) {
  if (!lignes.length) return null
  return (
    <section className="grid gap-2" aria-label={titre}>
      <div className="flex flex-wrap items-center gap-2.5">
        {couleur && <Pastille couleur={couleur} />}
        <h2 className="min-w-0 flex-1 font-sans text-[1.05rem] leading-tight font-bold tracking-normal">
          {titre}
        </h2>
        <span className="text-[15px] text-gris tabular-nums">{droite}</span>
      </div>
      <Groupe liste>
        {lignes.map((l) => {
          const contenu = (
            <>
              <span className="min-w-0 flex-1">
                <strong className="block text-base font-medium [overflow-wrap:anywhere]">
                  {l.libelle}
                </strong>
                {l.fcfa > 0 && (
                  <small className="block text-mini text-gris">{formaterFcfa(l.fcfa)}</small>
                )}
              </span>
              <b className="font-semibold whitespace-nowrap tabular-nums">
                {eur(l.centimes, true)}
              </b>
            </>
          )
          const classes =
            'flex min-h-[50px] w-full items-center gap-2.5 bg-surface px-3.5 py-2.5 text-left'
          return onCorriger ? (
            <button
              key={l.id}
              type="button"
              aria-haspopup="dialog"
              onClick={() => onCorriger(l.id)}
              className={`${classes} hover:bg-surface-2`}
            >
              {contenu}
            </button>
          ) : (
            <div key={l.id} className={classes}>
              {contenu}
            </div>
          )
        })}
      </Groupe>
    </section>
  )
}

/** Ce qui reste à dire sous le champ après un ajout : les lignes laissées de côté. */
interface Bilan {
  nonComprises: number
  totauxIgnores: number
  sansMontant: string[]
}

export function Mois() {
  const { annee = '', mois = '' } = useParams()
  const d = useDonnees()
  const actions = useActions()
  const toast = useToast()
  const { state } = useLocation()
  const [saisie, setSaisie] = useState('')
  const [type, setType] = useState<Type>('')
  const [bilan, setBilan] = useState<Bilan | null>(null)
  const [aCorriger, setACorriger] = useState<string | null>(null)
  const champ = useRef<HTMLTextAreaElement>(null)
  const cle = `${annee}-${mois}`
  const valide = /^\d{4}-(0[1-9]|1[0-2])$/.test(cle)

  // Un autre mois : on repart d'un champ vide.
  const [pour, setPour] = useState(cle)
  if (pour !== cle) {
    setPour(cle)
    setSaisie('')
    setBilan(null)
    setACorriger(null)
  }

  // Venu du bouton « Dépense » : le curseur attend dans le champ de saisie.
  useEffect(() => {
    if (valide && (state as { saisir?: boolean } | null)?.saisir) champ.current?.focus()
  }, [valide, state, cle])

  if (!valide) return <Introuvable quoi="Ce mois n’existe pas." />

  const budget = budgetDe(d, Number(annee))
  const archive = anneeArchivee(d, Number(annee))
  const lignes = lignesDu(d, cle)
  const t = totauxDuMois(lignes)
  const sur = (prevu: number | undefined) => (prevu ? ` sur ${eur(prevu)}` : '')
  const corriger = archive ? undefined : setACorriger
  const ligneACorriger = (aCorriger && lignes.find((l) => l.id === aCorriger)) || null

  const ajouter = () => {
    if (!saisie.trim()) return
    const r = actions.ajouterLignes(saisie, cle, type || null)
    setSaisie(r.nonComprises.join('\n'))
    const ids = r.ajoutees.map((l) => l.id)
    toast(
      messageAjout(r, cle),
      ids.length
        ? {
            texte: 'Annuler',
            faire: () => {
              actions.jeterLignes(ids)
              setSaisie(saisie)
            },
          }
        : undefined,
    )
    const reste = r.nonComprises.length || r.totauxIgnores || r.sansMontant.length
    setBilan(
      reste
        ? {
            nonComprises: r.nonComprises.length,
            totauxIgnores: r.totauxIgnores,
            sansMontant: r.sansMontant,
          }
        : null,
    )
    champ.current?.focus()
  }

  return (
    <>
      <title>{`${NomDuMois(cle)} ${annee} · MemoMe`}</title>
      <div className="flex flex-wrap items-center gap-3">
        <LienRond
          to={A.budget(Number(annee))}
          icone="gauche"
          etiquette={`Retour au budget ${annee}`}
        />
        <h1 className="min-w-0 flex-[1_1_11ch] text-[clamp(1.75rem,4.4vw,2.3rem)] leading-[1.1] font-bold">
          {NomDuMois(cle)} {annee}
        </h1>
        <nav aria-label="Autres mois" className="inline-flex gap-1">
          <LienRond to={A.mois(moisPrecedent(cle))} icone="gauche" etiquette="Mois précédent" />
          <LienRond to={A.mois(moisSuivant(cle))} icone="droite" etiquette="Mois suivant" />
        </nav>
      </div>
      <GrilleChiffres>
        <Chiffre libelle="Entrées" valeur={eur(t.entrees)} />
        <Chiffre libelle="Dépenses" valeur={eur(t.depenses)} />
        <Chiffre libelle="Épargne" valeur={eur(t.epargne)} />
        <Chiffre libelle="Reste" valeur={eur(t.reste)} negatif={t.reste < 0} />
      </GrilleChiffres>
      {archive ? (
        <Explication>Année archivée : ses lignes sont en lecture seule.</Explication>
      ) : (
        <div className="grid gap-2 rounded-grand border border-ligne bg-surface p-3.5">
          <ZoneTexte
            ref={champ}
            rows={1}
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                ajouter()
              }
            }}
            placeholder="Courses:45  ou  Taxi:25k"
            aria-label="Nouvelle ligne de budget"
            aria-describedby={bilan ? 'aide-saisie bilan-saisie' : 'aide-saisie'}
            aria-invalid={bilan?.nonComprises && saisie.trim() ? true : undefined}
            enterKeyHint="done"
            className="max-h-[220px] min-h-[52px] w-full rounded-moyen border-[1.5px] border-ligne-forte bg-surface px-3.5 py-3 text-note leading-[1.4] font-medium focus:border-encre"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Segment<Type>
              etiquette="Type de ligne"
              style="pilule"
              valeur={type}
              onChange={setType}
              options={[
                { valeur: '', texte: 'Auto' },
                { valeur: 'depense', texte: 'Dépense' },
                { valeur: 'entree', texte: 'Entrée' },
                { valeur: 'epargne', texte: 'Épargne' },
              ]}
            />
            <Bouton
              variante="argent"
              taille="petit"
              icone="plus"
              disabled={!saisie.trim()}
              onClick={ajouter}
            >
              Ajouter
            </Bouton>
          </div>
          {bilan && <BilanSaisie bilan={bilan} enAttente={saisie.trim() !== ''} />}
          <small id="aide-saisie" className="text-sm text-gris">
            Écris comme dans tes notes : k = mille FCFA, M = million, converti au taux fixe. Tu peux
            coller un mois entier : les blocs Entrée, Dépenses, Factures… sont reconnus.
          </small>
        </div>
      )}
      {lignes.length === 0 && (
        <Groupe>
          <Vide>Rien de noté en {nomDuMois(cle)}.</Vide>
        </Groupe>
      )}
      <Bloc
        titre="Entrées"
        lignes={lignes.filter((l) => l.genre === 'entree')}
        droite={eur(t.entrees)}
        onCorriger={corriger}
      />
      {GROUPES_DEPENSES.map((nom, g) => (
        <Bloc
          key={nom}
          titre={nom}
          couleur={COULEURS_GROUPES[g]}
          lignes={lignes.filter((l) => l.genre === 'depense' && l.groupe === g)}
          droite={eur(t.parGroupe[g]) + sur(budget?.cibles[g])}
          onCorriger={corriger}
        />
      ))}
      <Bloc
        titre={NOM_EPARGNE}
        lignes={lignes.filter((l) => l.genre === 'epargne')}
        droite={eur(t.epargne) + sur(budget?.epargne)}
        onCorriger={corriger}
      />
      <Bloc
        titre={NOM_MOUVEMENT}
        lignes={lignes.filter((l) => l.genre === 'mouvement')}
        droite={eur(t.mouvements)}
        onCorriger={corriger}
      />
      <ModaleLigne ligne={ligneACorriger} onFermer={() => setACorriger(null)} />
    </>
  )
}

/** Sous le champ, après un ajout : ce qui est resté dans le champ, et ce qui a été laissé de côté. */
function BilanSaisie({ bilan, enAttente }: { bilan: Bilan; enAttente: boolean }) {
  const { nonComprises, totauxIgnores, sansMontant } = bilan
  const infos = [
    totauxIgnores > 0 &&
      `${pluriel(totauxIgnores, 'ligne de total ignorée', 'lignes de total ignorées')} (T:) : tout est recalculé.`,
    sansMontant.length > 0 &&
      `${pluriel(sansMontant.length, 'libellé sans montant laissé', 'libellés sans montant laissés')} de côté : ${sansMontant.map((s) => s.replace(/\s*:.*$/, '')).join(', ')}.`,
  ].filter(Boolean)
  return (
    <div id="bilan-saisie" className="grid gap-1">
      {nonComprises > 0 && enAttente && (
        <small className="flex items-start gap-1.5 text-sm text-erreur">
          <Icone nom="alerte" className="mt-px size-[15px] flex-none" />
          {nonComprises > 1
            ? `${nonComprises} lignes non comprises sont restées dans le champ : corrige-les (Libellé:montant) ou efface-les.`
            : 'Une ligne non comprise est restée dans le champ : corrige-la (Libellé:montant) ou efface-la.'}
        </small>
      )}
      {infos.map((texte) => (
        <small key={texte as string} className="text-sm text-gris">
          {texte}
        </small>
      ))}
    </div>
  )
}
