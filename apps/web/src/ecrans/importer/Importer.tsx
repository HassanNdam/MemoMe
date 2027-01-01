import {
  CATEGORIE_ARCHIVES,
  ExportIllisible,
  lireExportPrototype,
  momentDe,
  type CleMois,
  type LectureExport,
} from '@memome/core'
import { useId, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { useActions, useDonnees } from '../../appli/donnees.ts'
import { nomDuMois, pluriel } from '../../appli/mois.ts'
import { Focus } from '../../mise-en-page/Focus.tsx'
import { Bouton, BoutonRond } from '../../ui/Bouton.tsx'
import { CLASSES_ENTREE, ZoneTexte } from '../../ui/Champs.tsx'
import { Icone } from '../../ui/Icone.tsx'
import { Carte, Groupe, Rang } from '../../ui/Surfaces.tsx'
import { cx } from '../../ui/cx.ts'
import { useToast } from '../../ui/toast.ts'

const CONTENUS = {
  notes: {
    titre: 'Importer tes notes',
    intro:
      'Depuis le prototype : Réglages, « Copier une sauvegarde », puis colle-la ici. Un fichier .json enregistré depuis le prototype marche aussi.',
    elements: [
      [
        'Tes notes',
        'Rangées dans leurs catégories, avec leurs échéances, leurs cases et leur statut',
      ],
      ['Tes budgets', 'Les lignes de chaque mois, classées dans les 5 groupes de dépenses'],
      ['Ton dictionnaire', 'Les libellés déjà classés, pour ranger seul ce que tu tapes'],
    ],
    bouton: 'Importer mes notes',
  },
  archives: {
    titre: 'Importer tes archives',
    intro:
      'Tes anciennes notes, pour les garder sous la main sans encombrer tes catégories. Tout va dans la catégorie Archives, en lecture seule. Choisis le fichier des archives, ou colle son contenu.',
    elements: [
      ['Tes notes de dépenses', 'Telles que tu les avais écrites, année par année'],
      ['Tes notes de projets', 'Ta note du téléphone et ton tableau d’objectifs d’origine'],
      ['Tes anciens budgets', 'Les lignes classées en 5 groupes, mois par mois, et cherchables'],
    ],
    bouton: 'Importer les archives',
  },
} as const

/** « décembre 2026 » */
const moisEnClair = (cle: CleMois) => `${nomDuMois(cle)} ${cle.slice(0, 4)}`

function Apercu({ lecture }: { lecture: LectureExport }) {
  const r = lecture.resume
  const rangs: [string, string][] = []
  if (r.notes)
    rangs.push([
      pluriel(r.notes, 'note', 'notes'),
      'Dans leurs catégories, comme dans le prototype',
    ])
  if (r.archives)
    rangs.push([
      pluriel(r.archives, 'note d’origine', 'notes d’origine'),
      'Dans Archives, en lecture seule',
    ])
  if (r.categories)
    rangs.push([
      pluriel(r.categories, 'catégorie à créer', 'catégories à créer'),
      lecture.listes.categories.map((c) => c.nom).join(', '),
    ])
  if (r.budgets)
    rangs.push([
      pluriel(r.budgets, 'budget', 'budgets'),
      lecture.listes.budgets
        .map((b) => b.annee)
        .toSorted()
        .join(', '),
    ])
  if (r.lignes && r.premierMois && r.dernierMois)
    rangs.push([
      `${pluriel(r.lignes, 'ligne', 'lignes')} de budget`,
      r.premierMois === r.dernierMois
        ? moisEnClair(r.premierMois)
        : `${pluriel(r.mois, 'mois', 'mois')}, de ${moisEnClair(r.premierMois)} à ${moisEnClair(r.dernierMois)}`,
    ])
  return (
    <>
      <Groupe liste>
        {rangs.length ? (
          rangs.map(([titre, detail]) => (
            <Rang
              key={titre}
              debut={<Icone nom="ok" className="size-5 text-succes" />}
              titre={titre}
              detail={detail}
              detailLibre
            />
          ))
        ) : (
          <Rang titre="Rien à importer" detail="Cette sauvegarde ne contient ni note ni budget." />
        )}
      </Groupe>
      {r.moisDejaRemplis.length > 0 && (
        <Carte className="flex items-start gap-2.5 bg-accent-pale text-base">
          <Icone nom="alerte" className="mt-0.5 size-5 flex-none text-accent-texte" />
          <p>
            Tu as déjà tapé des lignes en {r.moisDejaRemplis.map(moisEnClair).join(', ')} : l’import
            ajoute celles du prototype à côté. Vérifie les totaux de{' '}
            {r.moisDejaRemplis.length > 1 ? 'ces mois' : 'ce mois'} après l’import.
          </p>
        </Carte>
      )}
      {r.ignores > 0 && (
        <p className="text-base text-gris">
          {pluriel(r.ignores, 'élément illisible', 'éléments illisibles')} (note vide, ligne sans
          montant) {r.ignores > 1 ? 'seront laissés' : 'sera laissé'} de côté.
        </p>
      )}
    </>
  )
}

export function Importer() {
  const [params] = useSearchParams()
  const naviguer = useNavigate()
  const d = useDonnees()
  const { importer } = useActions()
  const toast = useToast()
  const type = params.get('type') === 'archives' ? 'archives' : 'notes'
  const c = CONTENUS[type]
  const idTexte = useId()
  const fichier = useRef<HTMLInputElement>(null)
  const [texte, setTexte] = useState('')
  const [lecture, setLecture] = useState<LectureExport | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)

  function lire(contenu: string) {
    try {
      setLecture(lireExportPrototype(contenu, d, momentDe()))
      setErreur(null)
    } catch (e) {
      setLecture(null)
      setErreur(e instanceof ExportIllisible ? e.message : 'Cette sauvegarde n’a pas pu être lue.')
    }
  }

  async function lancer() {
    if (!lecture) return
    setOccupe(true)
    try {
      const fait = await importer(lecture)
      const total = fait.notes + fait.budgets + fait.lignes + fait.categories
      toast(
        !total
          ? 'Rien de neuf : tout était déjà là'
          : type === 'archives'
            ? 'Archives importées'
            : `${pluriel(fait.notes, 'note importée', 'notes importées')}`,
      )
      naviguer(type === 'archives' ? A.categorie(CATEGORIE_ARCHIVES) : A.accueil)
    } finally {
      setOccupe(false)
    }
  }

  // Une seule action en bas, pleine largeur sur téléphone ; changer de sauvegarde reste dans l'écran.
  const pied = lecture ? (
    <Bouton key="importer" disabled={occupe || d.demo} onClick={() => void lancer()}>
      {occupe ? 'Import…' : c.bouton}
    </Bouton>
  ) : (
    <Bouton key="choisir" onClick={() => fichier.current?.click()}>
      Choisir le fichier
    </Bouton>
  )

  return (
    <Focus
      entete={<BoutonRond icone="gauche" etiquette="Retour" onClick={() => naviguer(A.accueil)} />}
      pied={pied}
    >
      <title>{`${c.titre} · MemoMe`}</title>
      <h1 className="text-[1.9rem] leading-[1.15] font-bold">{c.titre}</h1>
      {lecture ? (
        <>
          <p>Voici ce que la sauvegarde contient. Rien n’est doublé si tu relances l’import.</p>
          <Apercu lecture={lecture} />
          <div>
            <Bouton variante="texte" taille="petit" onClick={() => setLecture(null)}>
              Choisir une autre sauvegarde
            </Bouton>
          </div>
          {d.demo && (
            <p className="text-base text-gris">
              Tu regardes les exemples : l’import se fait sur tes vraies données, sans « ?demo ».
            </p>
          )}
        </>
      ) : (
        <>
          <p>{c.intro}</p>
          <Groupe liste>
            {c.elements.map(([titre, detail]) => (
              <Rang key={titre} titre={titre} detail={detail} detailLibre />
            ))}
          </Groupe>
          <input
            ref={fichier}
            type="file"
            accept=".json,application/json"
            aria-label="Fichier de la sauvegarde"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void f.text().then(lire)
            }}
          />
          <div className="grid gap-1.5">
            <label htmlFor={idTexte} className="text-sm leading-tight font-semibold text-gris">
              Ou colle la sauvegarde ici
            </label>
            <ZoneTexte
              id={idTexte}
              rows={3}
              spellCheck={false}
              value={texte}
              placeholder='{ "version": 1, "notes": [ … ] }'
              aria-invalid={erreur ? true : undefined}
              className={cx(
                CLASSES_ENTREE,
                'h-auto! max-h-48 min-h-[96px] py-3 font-mono text-[14px]! font-normal!',
                erreur && 'border-erreur!',
              )}
              onChange={(e) => setTexte(e.target.value)}
            />
            <div>
              <Bouton
                variante="secondaire"
                taille="petit"
                disabled={!texte.trim()}
                onClick={() => lire(texte)}
              >
                Lire la sauvegarde
              </Bouton>
            </div>
          </div>
          {erreur && (
            <p role="alert" className="flex items-start gap-2 text-base text-erreur">
              <Icone nom="alerte" className="mt-0.5 size-[18px] flex-none" />
              {erreur}
            </p>
          )}
        </>
      )}
    </Focus>
  )
}
