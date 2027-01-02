import { creerSauvegarde, estVide, jourDe, momentDe, nomDeSauvegarde } from '@memome/core'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { useCompte } from '../../appli/compte.ts'
import { useDonnees, type Donnees } from '../../appli/donnees.ts'
import { useEnLigne } from '../../appli/en-ligne.ts'
import { dateLongue, pluriel } from '../../appli/mois.ts'
import { ErreurApi, HorsLigne } from '../../appli/synchro/api.ts'
import { useTheme, type Theme } from '../../appli/theme.ts'
import { LigneSynchro } from '../../mise-en-page/EtatSynchro.tsx'
import { Bouton } from '../../ui/Bouton.tsx'
import { classesBouton } from '../../ui/classes-bouton.ts'
import { Icone } from '../../ui/Icone.tsx'
import { Modale } from '../../ui/Modale.tsx'
import { Carte, Groupe, Nombre, Rang, Section, TitreEcran, Vide } from '../../ui/Surfaces.tsx'
import { useToast } from '../../ui/toast.ts'

const THEMES: { valeur: Theme; texte: string }[] = [
  { valeur: 'light', texte: 'Clair' },
  { valeur: 'dark', texte: 'Sombre' },
  { valeur: 'auto', texte: 'Comme l’appareil' },
]

/** Un appareil connecté, tel que GET /me/devices le décrit. */
interface Appareil {
  id: number
  nom: string
  creeLe: string | null
  dernierUsage: string | null
  expireLe: string | null
  actuel: boolean
}

/** « aujourd’hui », « hier » ou « le jeudi 31 décembre 2026 ». */
function quand(instant: string | null, aujourdhui: string): string {
  if (!instant) return 'jamais'
  const jour = jourDe(new Date(instant))
  if (jour === aujourdhui) return 'aujourd’hui'
  const hier = jourDe(new Date(Date.parse(`${aujourdhui}T12:00:00`) - 86_400_000))
  return jour === hier ? 'hier' : `le ${dateLongue(jour)}`
}

/** La sauvegarde complète de l'appareil, en fichier JSON, sans passer par le serveur. */
function telechargerSauvegarde(d: Donnees) {
  const quand = momentDe()
  const sauvegarde = creerSauvegarde({ ...d, notes: d.notes.filter((n) => !estVide(n)) }, quand)
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(sauvegarde)], { type: 'application/json' }),
  )
  const lien = document.createElement('a')
  lien.href = url
  lien.download = nomDeSauvegarde(quand.jour)
  document.body.append(lien)
  lien.click()
  lien.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

function Appareils() {
  const d = useDonnees()
  const { api } = useCompte()
  const enLigne = useEnLigne()
  const toast = useToast()
  const [appareils, setAppareils] = useState<Appareil[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [aRetirer, setARetirer] = useState<Appareil | null>(null)

  useEffect(() => {
    if (!enLigne) return
    let actif = true
    api.appeler<{ appareils: Appareil[] }>('GET', '/me/devices').then(
      (r) => actif && (setAppareils(r.appareils), setErreur(null)),
      (e) =>
        actif &&
        setErreur(e instanceof HorsLigne ? 'Le serveur ne répond pas.' : String(e.message)),
    )
    return () => {
      actif = false
    }
  }, [api, enLigne])

  async function retirer(a: Appareil) {
    setARetirer(null)
    try {
      await api.appeler('DELETE', `/me/devices/${a.id}`)
      setAppareils((liste) => liste?.filter((x) => x.id !== a.id) ?? null)
      toast(`${a.nom} est déconnecté`)
    } catch (e) {
      toast(e instanceof ErreurApi ? e.message : 'Pas pu déconnecter l’appareil. Réessaie.')
    }
  }

  return (
    <>
      <Groupe liste>
        {!enLigne ? (
          <Vide>Il faut du réseau pour voir tes appareils.</Vide>
        ) : erreur ? (
          <Vide>{erreur}</Vide>
        ) : !appareils ? (
          <Vide>Chargement…</Vide>
        ) : (
          appareils.map((a) => (
            <Rang
              key={a.id}
              debut={<Icone nom="appareil" className="size-5 text-gris" />}
              titre={a.nom}
              detail={
                a.actuel
                  ? 'Cet appareil'
                  : `Utilisé ${quand(a.dernierUsage ?? a.creeLe, d.aujourdhui)}`
              }
              fin={
                !a.actuel && (
                  <Bouton variante="texte" taille="petit" onClick={() => setARetirer(a)}>
                    Déconnecter
                  </Bouton>
                )
              }
            />
          ))
        )}
      </Groupe>
      <Modale
        titre={`Déconnecter ${aRetirer?.nom ?? 'cet appareil'} ?`}
        ouverte={aRetirer !== null}
        onFermer={() => setARetirer(null)}
        actions={
          <>
            <Bouton variante="secondaire" taille="petit" onClick={() => setARetirer(null)}>
              Annuler
            </Bouton>
            <Bouton variante="danger" taille="petit" onClick={() => aRetirer && retirer(aRetirer)}>
              Déconnecter
            </Bouton>
          </>
        }
      >
        <p className="text-base text-gris">
          Il ne recevra ni n’enverra plus rien, et demandera un nouveau code pour rouvrir MemoMe.
          Pour un téléphone perdu, c’est ce qu’il faut faire.
        </p>
      </Modale>
    </>
  )
}

function Compte() {
  const { session, api, deconnecter } = useCompte()
  const enLigne = useEnLigne()
  const toast = useToast()
  const [quitter, setQuitter] = useState(false)
  if (!session) return null

  async function ouvrirDocumentation() {
    // Ouvert tout de suite, rempli ensuite : Safari bloque une fenêtre ouverte après une attente.
    const fenetre = window.open('', '_blank')
    try {
      const { adresse } = await api.appeler<{ adresse: string }>('POST', '/auth/docs')
      if (fenetre) fenetre.location.href = adresse
      else window.location.href = adresse
    } catch {
      fenetre?.close()
      toast('Pas pu ouvrir la documentation. Réessaie avec du réseau.')
    }
  }

  return (
    <Section titre="Ton compte">
      <Carte className="grid gap-3.5">
        <LigneSynchro />
        <p className="text-base">
          Connecté avec <strong>{session.email}</strong>
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          <Bouton variante="secondaire" taille="petit" onClick={() => setQuitter(true)}>
            Me déconnecter
          </Bouton>
          <Bouton
            variante="texte"
            taille="petit"
            disabled={!enLigne}
            onClick={() => void ouvrirDocumentation()}
          >
            Documentation de l’API
          </Bouton>
        </div>
      </Carte>
      <h3 className="mt-5 mb-2.5 px-1 text-[15px] font-semibold text-gris">Appareils connectés</h3>
      <Appareils />
      <Modale
        titre="Te déconnecter de cet appareil ?"
        ouverte={quitter}
        onFermer={() => setQuitter(false)}
        actions={
          <>
            <Bouton variante="secondaire" taille="petit" onClick={() => setQuitter(false)}>
              Annuler
            </Bouton>
            <Bouton
              taille="petit"
              onClick={() => {
                setQuitter(false)
                void deconnecter()
              }}
            >
              Me déconnecter
            </Bouton>
          </>
        }
      >
        <p className="text-base text-gris">
          Ce qui attend part d’abord au serveur. Tes notes restent sur cet appareil, fermées,
          jusqu’à ta prochaine connexion.
        </p>
      </Modale>
    </Section>
  )
}

export function Reglages() {
  const d = useDonnees()
  const { synchro, session } = useCompte()
  const enLigne = useEnLigne()
  const toast = useToast()
  const theme = useTheme()
  const [effacer, setEffacer] = useState(false)
  const notes = d.notes.filter((n) => !n.supprimeLe).length
  const jetees = d.notes.length - notes
  const effacementImpossible = !!session && !enLigne

  async function toutEffacer() {
    setEffacer(false)
    if (!synchro) {
      toast('Exemples : rien n’est enregistré, rien à effacer.')
      return
    }
    try {
      await synchro.toutEffacer()
      toast('Tout est effacé')
    } catch (e) {
      toast(
        e instanceof HorsLigne
          ? 'Le serveur ne répond pas : rien n’a été effacé.'
          : 'Pas pu tout effacer. Réessaie.',
      )
    }
  }

  return (
    <>
      <TitreEcran titre="Réglages" />
      <Section titre="Apparence">
        <Carte className="grid gap-3.5">
          <div role="group" aria-label="Thème" className="flex flex-wrap items-center gap-2.5">
            {THEMES.map((t) => (
              <Bouton
                key={t.valeur}
                taille="petit"
                variante={theme.choisi === t.valeur ? 'principal' : 'secondaire'}
                aria-pressed={theme.choisi === t.valeur}
                onClick={() => theme.choisir(t.valeur)}
              >
                {t.texte}
              </Bouton>
            ))}
          </div>
          <p className="text-base text-gris">
            {theme.choisi === 'auto'
              ? `MemoMe suit ton appareil : ${theme.affiche === 'dark' ? 'sombre' : 'clair'} en ce moment.`
              : 'Ce choix vaut pour cet appareil.'}
          </p>
        </Carte>
      </Section>
      <Section titre="Catégories">
        <Groupe>
          <Rang
            vers={A.categories}
            titre="Tes catégories"
            detail="Nom, couleur, affichage, place dans le menu, suppression"
            chevron
          />
        </Groupe>
      </Section>
      <Compte />
      <Section titre="Sauvegardes et rappels">
        <Groupe>
          <Rang
            vers={A.sauvegardes}
            debut={<Icone nom="nuage" className="size-5 text-gris" />}
            titre="Sauvegardes"
            detail="Chaque nuit sur ton serveur et dans Google Drive, chaque soir dans iCloud Drive"
            chevron
          />
          <Rang
            vers={A.rappels}
            debut={<Icone nom="horloge" className="size-5 text-gris" />}
            titre="Rappels du matin"
            detail="Les échéances du jour par e-mail et en notification"
            chevron
          />
        </Groupe>
      </Section>
      <Section titre="Tes données">
        <Carte className="grid gap-3.5">
          <p className="text-base">
            {pluriel(notes, 'note', 'notes')}, {pluriel(d.budgets.length, 'budget', 'budgets')},{' '}
            {pluriel(d.lignes.length, 'ligne', 'lignes')} de budget.
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <Bouton
              variante="secondaire"
              taille="petit"
              icone="copier"
              onClick={() => telechargerSauvegarde(d)}
            >
              Télécharger une sauvegarde
            </Bouton>
            <Link to={A.sauvegardes} className={classesBouton('secondaire', 'petit')}>
              Restaurer une sauvegarde
            </Link>
            <Link to={A.importer()} className={classesBouton('secondaire', 'petit')}>
              Importer mes notes du prototype
            </Link>
            <Link to={A.importer('archives')} className={classesBouton('secondaire', 'petit')}>
              Importer les archives
            </Link>
          </div>
          <p className="text-base text-gris">
            La sauvegarde est un fichier JSON avec toutes tes notes et tes budgets : garde-le sur
            iCloud Drive ou Google Drive.
          </p>
        </Carte>
      </Section>
      <Section titre="Corbeille">
        <Groupe>
          <Rang
            vers={A.corbeille}
            titre="Notes supprimées"
            detail="Gardées 30 jours, puis effacées"
            fin={<Nombre>{jetees}</Nombre>}
            chevron
          />
        </Groupe>
      </Section>
      <Section titre="Données d’exemple">
        <Carte className="grid gap-3 text-base">
          <p className="text-gris">
            Des notes et des dépenses inventées, pour voir les écrans remplis. Elles ne sont
            enregistrées nulle part.
          </p>
          <div>
            {/* Un vrai rechargement : les données sont lues au démarrage. */}
            <a
              href={d.demo ? '/reglages?demo=0' : '/reglages?demo'}
              className={classesBouton('secondaire', 'petit')}
            >
              {d.demo ? 'Masquer les exemples' : 'Afficher les exemples'}
            </a>
          </div>
        </Carte>
      </Section>
      <section aria-label="Tout effacer">
        <Carte className="flex flex-wrap items-center gap-3">
          <span className="min-w-[200px] flex-1">
            Effacer toutes les notes et les budgets
            {effacementImpossible && (
              <small className="block text-petit text-gris">
                Il faut du réseau : l’effacement vaut pour tous tes appareils.
              </small>
            )}
          </span>
          <Bouton
            variante="danger"
            taille="petit"
            icone="corbeille"
            disabled={effacementImpossible}
            onClick={() => setEffacer(true)}
          >
            Tout effacer
          </Bouton>
        </Carte>
      </section>
      <Modale
        titre="Tout effacer ?"
        ouverte={effacer}
        onFermer={() => setEffacer(false)}
        actions={
          <>
            <Bouton variante="secondaire" taille="petit" onClick={() => setEffacer(false)}>
              Annuler
            </Bouton>
            <Bouton variante="danger" taille="petit" onClick={() => void toutEffacer()}>
              Tout effacer
            </Bouton>
          </>
        }
      >
        <p className="text-base text-gris">
          Toutes les notes et tous les budgets seront supprimés
          {session ? ' de tous tes appareils' : ' de cet appareil'}, sans retour possible.
          Télécharge une sauvegarde avant si tu veux pouvoir revenir en arrière.
        </p>
      </Modale>
    </>
  )
}
