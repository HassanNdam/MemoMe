import { useState } from 'react'
import { useCompte } from '../../appli/compte.ts'
import { instantEnClair, type EtatSauvegardes } from '../../appli/sauvegardes.ts'
import { ErreurApi, HorsLigne } from '../../appli/synchro/api.ts'
import { Bandeau } from '../../ui/Bandeau.tsx'
import { Bouton } from '../../ui/Bouton.tsx'
import { Icone } from '../../ui/Icone.tsx'
import { Modale } from '../../ui/Modale.tsx'
import { Carte } from '../../ui/Surfaces.tsx'
import { useToast } from '../../ui/toast.ts'

/** Une valeur à recopier dans l'appli Raccourcis, avec son bouton « Copier ». */
function AValeur({ libelle, valeur }: { libelle: string; valeur: string }) {
  const toast = useToast()
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5">
      <span className="text-sm font-semibold text-gris">{libelle}</span>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-moyen bg-surface-2 px-3 py-2.5 font-mono text-[14px]">
          {valeur}
        </code>
        <Bouton
          variante="secondaire"
          taille="petit"
          icone="copier"
          aria-label={`Copier : ${libelle}`}
          onClick={() =>
            void navigator.clipboard
              ?.writeText(valeur)
              .then(() => toast(`${libelle} : copié`))
              .catch(() => toast('Pas pu copier. Sélectionne le texte à la main.'))
          }
        >
          Copier
        </Bouton>
      </div>
    </div>
  )
}

/** Espaces insécables dans les guillemets : le nom ne se coupe pas de ses guillemets. */
const NOM_RACCOURCI = '«\u00a0Sauvegarde MemoMe\u00a0»'

/** La marche à suivre sur l'iPhone, une fois : le raccourci, puis l'automatisation du soir. */
function Etapes({ adresse, jeton }: { adresse: string; jeton: string | null }) {
  return (
    // Colonnes en minmax(0, 1fr) : la longue valeur du jeton se coupe au lieu d'élargir la page.
    <ol className="grid min-w-0 list-decimal grid-cols-[minmax(0,1fr)] gap-3 pl-5 text-base marker:font-semibold marker:text-gris">
      <li>
        Sur l’iPhone, ouvre l’appli <b>Raccourcis</b>, touche <b>+</b> et nomme le raccourci{' '}
        {NOM_RACCOURCI}.
      </li>
      <li>
        {/* Le contenu en grille dans un bloc à part : un <li> en grille perdrait son numéro. */}
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5">
          <span>
            Ajoute l’action <b>Obtenir le contenu de l’URL</b> et colle l’adresse. Touche{' '}
            <b>Afficher plus</b>, puis dans <b>En-têtes</b>, ajoute la clé <b>Authorization</b> avec
            la valeur ci-dessous.
          </span>
          <AValeur libelle="Adresse" valeur={adresse} />
          {jeton ? (
            <AValeur libelle="Valeur d’Authorization" valeur={`Bearer ${jeton}`} />
          ) : (
            <span className="text-gris">
              La valeur n’est montrée qu’à la création du jeton : crée un nouveau jeton pour la
              revoir.
            </span>
          )}
        </div>
      </li>
      <li>
        Ajoute l’action <b>Enregistrer le fichier</b>, désactive <b>Demander où enregistrer</b> et
        choisis le dossier <b>iCloud Drive › MemoMe</b> (crée-le dans l’appli Fichiers au besoin).
      </li>
      <li>
        Touche ▶ pour l’essayer : un fichier <b>memome-…memome</b> apparaît dans le dossier.
      </li>
      <li>
        Onglet <b>Automatisation</b>, <b>+</b>, <b>Heure de la journée</b> : 21:00, chaque jour,{' '}
        <b>Exécuter immédiatement</b>. Choisis le raccourci {NOM_RACCOURCI}.
      </li>
    </ol>
  )
}

export function Raccourci({
  etat,
  demo,
  aujourdhui,
  onChange,
}: {
  etat: EtatSauvegardes['raccourci']
  demo: boolean
  aujourdhui: string
  onChange: () => void
}) {
  const { api } = useCompte()
  const toast = useToast()
  const [cree, setCree] = useState<{ jeton: string; adresse: string } | null>(null)
  const [etapes, setEtapes] = useState(false)
  const [revoquer, setRevoquer] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const adresse = `${location.origin}/api/v1/export/ios`

  async function creer() {
    if (demo) {
      setCree({ jeton: '7|exemple-de-jeton-pour-le-raccourci', adresse })
      return
    }
    setOccupe(true)
    try {
      setCree(await api.appeler<{ jeton: string; adresse: string }>('POST', '/raccourci'))
      onChange()
    } catch (e) {
      toast(e instanceof ErreurApi ? e.message : 'Pas pu créer le jeton. Réessaie avec du réseau.')
    } finally {
      setOccupe(false)
    }
  }

  async function retirer() {
    setRevoquer(false)
    if (demo) return toast('Exemples : rien n’est révoqué.')
    try {
      await api.appeler('DELETE', '/raccourci')
      setCree(null)
      toast('Le raccourci ne récupère plus rien')
      onChange()
    } catch (e) {
      toast(e instanceof HorsLigne ? 'Le serveur ne répond pas.' : 'Pas pu révoquer. Réessaie.')
    }
  }

  if (cree) {
    return (
      <Carte className="grid gap-4">
        <p className="flex items-start gap-2 text-base">
          <Icone nom="alerte" className="mt-0.5 size-[18px] flex-none text-accent-texte" />
          <span>
            Recopie-le maintenant dans l’appli Raccourcis : ce jeton ne sera plus montré. Il ne
            donne accès qu’aux sauvegardes chiffrées, rien d’autre.
          </span>
        </p>
        <Etapes adresse={cree.adresse} jeton={cree.jeton} />
        <div>
          <Bouton variante="secondaire" taille="petit" onClick={() => setCree(null)}>
            C’est fait
          </Bouton>
        </div>
      </Carte>
    )
  }

  if (!etat.actif) {
    return (
      <Carte className="grid gap-3.5 text-base">
        <p>
          Chaque soir, l’appli Raccourcis de ton iPhone récupère une sauvegarde chiffrée et
          l’enregistre dans iCloud Drive. Il lui faut un jeton à elle, qui ne sert qu’à ça.
        </p>
        <div>
          <Bouton taille="petit" disabled={occupe} onClick={() => void creer()}>
            Créer le jeton du raccourci
          </Bouton>
        </div>
      </Carte>
    )
  }

  const recupere = etat.dernierUsage
  return (
    <div className="grid gap-2.5">
      <Bandeau
        ton={recupere ? 'vert' : 'neutre'}
        icone={recupere ? 'ok' : 'horloge'}
        titre={
          recupere
            ? `Dernière copie récupérée ${instantEnClair(recupere, aujourdhui)}`
            : 'Le raccourci n’est pas encore passé'
        }
        actions={
          <>
            <Bouton variante="texte" taille="petit" onClick={() => setEtapes((e) => !e)}>
              {etapes ? 'Masquer la marche à suivre' : 'Voir la marche à suivre'}
            </Bouton>
            <Bouton variante="texte" taille="petit" disabled={occupe} onClick={() => void creer()}>
              Nouveau jeton
            </Bouton>
            <Bouton variante="texte" taille="petit" onClick={() => setRevoquer(true)}>
              Révoquer
            </Bouton>
          </>
        }
      >
        {etat.creeLe ? `Jeton créé ${instantEnClair(etat.creeLe, aujourdhui)}.` : null}
      </Bandeau>
      {etapes && (
        <Carte>
          <Etapes adresse={adresse} jeton={null} />
        </Carte>
      )}
      <Modale
        titre="Révoquer le jeton du raccourci ?"
        ouverte={revoquer}
        onFermer={() => setRevoquer(false)}
        actions={
          <>
            <Bouton variante="secondaire" taille="petit" onClick={() => setRevoquer(false)}>
              Annuler
            </Bouton>
            <Bouton variante="danger" taille="petit" onClick={() => void retirer()}>
              Révoquer
            </Bouton>
          </>
        }
      >
        <p className="text-base text-gris">
          Le raccourci ne récupérera plus rien. Les copies déjà dans iCloud Drive restent.
        </p>
      </Modale>
    </div>
  )
}
