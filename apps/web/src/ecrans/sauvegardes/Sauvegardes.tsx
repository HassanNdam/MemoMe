import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useCompte } from '../../appli/compte.ts'
import { useDonnees } from '../../appli/donnees.ts'
import { useEnLigne } from '../../appli/en-ligne.ts'
import { pluriel } from '../../appli/mois.ts'
import {
  APERCU_DEMO,
  heureEnClair,
  instantCourt,
  instantEnClair,
  sauvegardesDemo,
  tailleEnClair,
  type Apercu,
  type EtatSauvegardes,
  type Sauvegarde,
} from '../../appli/sauvegardes.ts'
import { useDuServeur } from '../../appli/serveur.ts'
import { ErreurApi, HorsLigne } from '../../appli/synchro/api.ts'
import { Bandeau } from '../../ui/Bandeau.tsx'
import { Bouton } from '../../ui/Bouton.tsx'
import { Icone } from '../../ui/Icone.tsx'
import { Carte, Explication, Groupe, Rang, Section, TitreEcran, Vide } from '../../ui/Surfaces.tsx'
import { useToast } from '../../ui/toast.ts'
import { ModaleRestauration, type Source } from './Restauration.tsx'
import { Raccourci } from './Raccourci.tsx'

const message = (e: unknown, sinon: string) =>
  e instanceof HorsLigne
    ? 'Le serveur ne répond pas. Réessaie avec du réseau.'
    : e instanceof ErreurApi
      ? e.message
      : sinon

/** Ce que Google a répondu, au retour de sa page d'accord (?google=…). */
const RETOURS_GOOGLE: Record<string, string> = {
  refuse: 'Tu as refusé l’accès sur la page de Google : Google Drive n’est pas relié.',
  portee:
    'La case d’accès à Google Drive était décochée sur la page de Google. Relie à nouveau en la laissant cochée.',
  expire: 'La page de Google est restée ouverte trop longtemps. Relie à nouveau.',
  echec: 'Google n’a pas pu relier ton Drive. Réessaie dans un moment.',
}

const ORIGINES: Record<Sauvegarde['declenchee'], string> = {
  nuit: '',
  manuelle: 'à la demande',
  restauration: 'avant une restauration',
}

/** « 2 340 éléments · 79 Ko · aussi dans Google Drive » */
function detail(s: Sauvegarde): string {
  if (s.serveur === 'echec') return s.erreur ?? 'Échec'
  const morceaux = [
    s.elements !== null ? pluriel(s.elements, 'élément', 'éléments') : null,
    s.taille !== null ? tailleEnClair(s.taille) : null,
    s.google === 'ok'
      ? 'aussi dans Google Drive'
      : s.google === 'echec'
        ? 'pas dans Google Drive'
        : null,
    ORIGINES[s.declenchee] || null,
  ]
  return morceaux.filter(Boolean).join(' · ')
}

function Derniere({
  etat,
  aujourdhui,
  occupe,
  onSauvegarder,
}: {
  etat: EtatSauvegardes
  aujourdhui: string
  occupe: boolean
  onSauvegarder: () => void
}) {
  const bouton = (
    <Bouton taille="petit" icone="nuage" disabled={occupe || !etat.cle} onClick={onSauvegarder}>
      {occupe ? 'Sauvegarde…' : 'Sauvegarder maintenant'}
    </Bouton>
  )
  if (!etat.cle) {
    return (
      <Bandeau ton="rouge" icone="alerte" titre="Aucune sauvegarde ne se fait">
        La clé de chiffrement n’est pas réglée sur le serveur. Une fois, en SSH :{' '}
        <code className="font-mono text-[14px]">php artisan memome:cles</code>, puis garde la clé
        dans ton gestionnaire de mots de passe.
      </Bandeau>
    )
  }
  const derniere = etat.sauvegardes.find((s) => s.serveur === 'ok')
  const echec = etat.sauvegardes[0]?.serveur === 'echec' ? etat.sauvegardes[0] : null
  if (echec) {
    return (
      <Bandeau
        ton="rouge"
        icone="alerte"
        titre={`La sauvegarde ${instantEnClair(echec.le, aujourdhui)} a échoué`}
        actions={bouton}
      >
        {echec.erreur}
        {derniere && ` La dernière réussie date de ${instantEnClair(derniere.le, aujourdhui)}.`}
      </Bandeau>
    )
  }
  if (!derniere) {
    return (
      <Bandeau
        ton="neutre"
        icone="horloge"
        titre={`Première sauvegarde cette nuit, après ${heureEnClair(etat.heure)}`}
        actions={bouton}
      >
        Ou lance-la tout de suite.
      </Bandeau>
    )
  }
  return (
    <Bandeau
      ton={derniere.google === 'echec' ? 'rouge' : 'vert'}
      icone={derniere.google === 'echec' ? 'alerte' : 'ok'}
      titre={`Sauvegardé ${instantEnClair(derniere.le, aujourdhui)}`}
      actions={bouton}
    >
      {derniere.google === 'echec' ? derniere.erreur : detail(derniere)}
    </Bandeau>
  )
}

function ListeServeur({
  sauvegardes,
  aujourdhui,
  onRestaurer,
}: {
  sauvegardes: Sauvegarde[]
  aujourdhui: string
  onRestaurer: (s: Sauvegarde) => void
}) {
  const [tout, setTout] = useState(false)
  const montrees = tout ? sauvegardes : sauvegardes.slice(0, 7)
  if (!sauvegardes.length) {
    return (
      <Groupe>
        <Vide>Les sauvegardes du serveur viendront ici, une par nuit, 30 gardées.</Vide>
      </Groupe>
    )
  }
  return (
    <>
      <Groupe liste>
        {montrees.map((s) => (
          <Rang
            key={s.id}
            debut={
              s.serveur === 'ok' ? (
                <Icone nom="ok" className="size-5 text-succes" />
              ) : (
                <Icone nom="alerte" className="size-5 text-erreur" />
              )
            }
            titre={instantCourt(s.le, aujourdhui)}
            detail={detail(s)}
            detailLibre
            fin={
              s.serveur === 'ok' && (
                <Bouton variante="texte" taille="petit" onClick={() => onRestaurer(s)}>
                  Restaurer
                </Bouton>
              )
            }
          />
        ))}
      </Groupe>
      {sauvegardes.length > montrees.length && (
        <div className="mt-2">
          <Bouton variante="texte" taille="petit" onClick={() => setTout(true)}>
            Afficher les {sauvegardes.length - montrees.length} autres
          </Bouton>
        </div>
      )}
    </>
  )
}

function GoogleDrive({
  etat,
  demo,
  onChange,
}: {
  etat: EtatSauvegardes['google']
  demo: boolean
  onChange: () => void
}) {
  const { api } = useCompte()
  const toast = useToast()
  const [occupe, setOccupe] = useState(false)

  async function relier() {
    if (demo) return toast('Exemples : rien n’est relié.')
    setOccupe(true)
    try {
      const { adresse } = await api.appeler<{ adresse: string }>('POST', '/google')
      window.location.href = adresse
    } catch (e) {
      setOccupe(false)
      toast(message(e, 'Pas pu ouvrir la page de Google. Réessaie.'))
    }
  }

  async function delier() {
    if (demo) return toast('Exemples : rien n’est délié.')
    setOccupe(true)
    try {
      await api.appeler('DELETE', '/google')
      toast('Google Drive est délié')
      onChange()
    } catch (e) {
      toast(message(e, 'Pas pu délier Google Drive. Réessaie.'))
    } finally {
      setOccupe(false)
    }
  }

  if (!etat.configure) {
    return (
      <Carte className="grid gap-2 text-base">
        <p>
          À régler une fois sur le serveur : un projet Google Cloud à toi, qui donne à MemoMe le
          droit de déposer ses sauvegardes dans ton Drive, et rien d’autre.
        </p>
        <p className="text-gris">
          La marche à suivre est dans{' '}
          <code className="font-mono text-[14px]">docs/runbooks/google-drive.md</code> (une dizaine
          de minutes).
        </p>
      </Carte>
    )
  }
  if (!etat.relie) {
    return (
      <Carte className="grid gap-3.5 text-base">
        <p>
          Chaque nuit, une copie chiffrée part dans un dossier « {etat.dossier} » de ton Drive, et
          les 30 dernières y restent. MemoMe ne voit que les fichiers qu’il y dépose.
        </p>
        <div>
          <Bouton taille="petit" disabled={occupe} onClick={() => void relier()}>
            {occupe ? 'Ouverture de Google…' : 'Relier Google Drive'}
          </Bouton>
        </div>
      </Carte>
    )
  }
  return (
    <Bandeau
      ton={etat.erreur ? 'rouge' : 'vert'}
      icone={etat.erreur ? 'alerte' : 'ok'}
      titre={
        etat.erreur
          ? 'Google Drive ne reçoit plus les sauvegardes'
          : `Relié${etat.email ? ` à ${etat.email}` : ''}`
      }
      actions={
        <>
          {etat.erreur && (
            <Bouton taille="petit" disabled={occupe} onClick={() => void relier()}>
              Relier à nouveau
            </Bouton>
          )}
          <Bouton variante="texte" taille="petit" disabled={occupe} onClick={() => void delier()}>
            Délier Google Drive
          </Bouton>
        </>
      }
    >
      {etat.erreur ?? `Dossier « ${etat.dossier} », les 30 dernières sauvegardes.`}
    </Bandeau>
  )
}

export function Sauvegardes() {
  const d = useDonnees()
  const { api, synchro } = useCompte()
  const enLigne = useEnLigne()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const serveur = useDuServeur<EtatSauvegardes>('/backups', sauvegardesDemo)
  const etat = serveur.valeur
  const fichier = useRef<HTMLInputElement>(null)
  const [sauvegarde, setSauvegarde] = useState(false)
  const [source, setSource] = useState<Source | null>(null)
  const [contenu, setContenu] = useState<string | null>(null)
  const [apercu, setApercu] = useState<Apercu | null>(null)
  const [erreurApercu, setErreurApercu] = useState<string | null>(null)
  const [restauration, setRestauration] = useState(false)
  const retourGoogle = params.get('google')

  // Au retour de la page de Google : le dire une fois, puis nettoyer l'adresse.
  useEffect(() => {
    if (!retourGoogle) return
    if (retourGoogle === 'relie')
      toast('Google Drive est relié : la prochaine sauvegarde y partira')
    setParams(
      (p) => {
        p.delete('google')
        return p
      },
      { replace: true },
    )
  }, [retourGoogle, setParams, toast])
  const [erreurGoogle] = useState(() =>
    retourGoogle && retourGoogle !== 'relie' ? (RETOURS_GOOGLE[retourGoogle] ?? null) : null,
  )

  async function sauvegarder() {
    if (serveur.demo) return toast('Exemples : rien n’est sauvegardé.')
    setSauvegarde(true)
    try {
      const faite = await api.appeler<Sauvegarde>('POST', '/backups')
      toast(
        faite.google === 'echec'
          ? 'Sauvegardé sur le serveur, pas dans Google Drive'
          : 'Sauvegarde faite',
      )
    } catch (e) {
      toast(message(e, 'La sauvegarde a échoué. Réessaie.'))
    } finally {
      setSauvegarde(false)
      serveur.recharger()
    }
  }

  async function ouvrirApercu(s: Source, texte: string | null) {
    setSource(s)
    setContenu(texte)
    setApercu(null)
    setErreurApercu(null)
    if (serveur.demo)
      return setApercu({ ...APERCU_DEMO, exporteLe: s.type === 'serveur' ? s.le : null })
    try {
      const r = await api.appeler<{ apercu: Apercu }>(
        'POST',
        s.type === 'serveur' ? `/backups/${s.id}/restore` : '/restore',
        s.type === 'serveur' ? {} : { fichier: texte },
      )
      setApercu(r.apercu)
    } catch (e) {
      setErreurApercu(message(e, 'Cette sauvegarde n’a pas pu être lue.'))
    }
  }

  function fermer() {
    if (restauration) return
    setSource(null)
    setContenu(null)
  }

  async function restaurer() {
    if (!source) return
    if (serveur.demo || !synchro) {
      fermer()
      return toast('Exemples : rien n’est remplacé.')
    }
    setRestauration(true)
    try {
      await synchro.restaurer(
        source.type === 'serveur' ? `/backups/${source.id}/restore` : '/restore',
        source.type === 'serveur' ? {} : { fichier: contenu },
      )
      toast('Sauvegarde restaurée')
      setSource(null)
      setContenu(null)
      serveur.recharger()
    } catch (e) {
      setErreurApercu(message(e, 'La restauration a échoué : rien n’a été remplacé.'))
    } finally {
      setRestauration(false)
    }
  }

  return (
    <>
      <TitreEcran titre="Sauvegardes" />
      <Explication>
        Chaque nuit, tout MemoMe est chiffré et rangé sur ton serveur et dans Google Drive ; chaque
        soir, ton iPhone en garde une copie dans iCloud Drive.
      </Explication>
      {erreurGoogle && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-moyen bg-erreur-pale p-3 text-base"
        >
          <Icone nom="alerte" className="mt-0.5 size-[18px] flex-none text-erreur" />
          {erreurGoogle}
        </p>
      )}
      {!etat ? (
        <Carte>
          <Vide>{serveur.erreur ?? 'Chargement…'}</Vide>
        </Carte>
      ) : (
        <>
          <Derniere
            etat={etat}
            aujourdhui={d.aujourdhui}
            occupe={sauvegarde || !enLigne}
            onSauvegarder={() => void sauvegarder()}
          />
          <Section
            titre="Sur ton serveur"
            droite={`${etat.sauvegardes.filter((s) => s.serveur === 'ok').length} / 30`}
          >
            <ListeServeur
              sauvegardes={etat.sauvegardes}
              aujourdhui={d.aujourdhui}
              onRestaurer={(s) => void ouvrirApercu({ type: 'serveur', id: s.id, le: s.le }, null)}
            />
          </Section>
          <Section titre="Google Drive">
            <GoogleDrive etat={etat.google} demo={serveur.demo} onChange={serveur.recharger} />
          </Section>
          <Section titre="iCloud Drive, par ton iPhone">
            <Raccourci
              etat={etat.raccourci}
              demo={serveur.demo}
              aujourdhui={d.aujourdhui}
              onChange={serveur.recharger}
            />
          </Section>
        </>
      )}
      <Section titre="Restaurer depuis un fichier">
        <Carte className="grid gap-3.5 text-base">
          <p>
            Un fichier <b>.memome</b> (serveur, Google Drive, iCloud Drive) ou <b>.json</b> («
            Télécharger une sauvegarde »). Tu verras ce qu’il contient avant que quoi que ce soit ne
            change.
          </p>
          <input
            ref={fichier}
            type="file"
            accept=".memome,.json,application/json,application/octet-stream"
            aria-label="Fichier de sauvegarde à restaurer"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f)
                void f.text().then((texte) => ouvrirApercu({ type: 'fichier', nom: f.name }, texte))
            }}
          />
          <div>
            <Bouton
              variante="secondaire"
              taille="petit"
              disabled={!enLigne && !serveur.demo}
              onClick={() => fichier.current?.click()}
            >
              Choisir un fichier
            </Bouton>
          </div>
        </Carte>
      </Section>
      <ModaleRestauration
        source={source}
        apercu={apercu}
        erreur={erreurApercu}
        occupe={restauration}
        aujourdhui={d.aujourdhui}
        onFermer={fermer}
        onConfirmer={() => void restaurer()}
      />
    </>
  )
}
