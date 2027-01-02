import { useId, useState } from 'react'
import { useCompte } from '../../appli/compte.ts'
import { pluriel } from '../../appli/mois.ts'
import { abonner, desabonner, possibilite } from '../../appli/notifications.ts'
import { heureEnClair, rappelsDemo, type EtatRappels } from '../../appli/sauvegardes.ts'
import { useDuServeur } from '../../appli/serveur.ts'
import { ErreurApi, HorsLigne } from '../../appli/synchro/api.ts'
import { Bandeau } from '../../ui/Bandeau.tsx'
import { Bouton } from '../../ui/Bouton.tsx'
import { CaseACocher, CLASSES_ENTREE } from '../../ui/Champs.tsx'
import { Carte, Explication, Section, TitreEcran, Vide } from '../../ui/Surfaces.tsx'
import { cx } from '../../ui/cx.ts'
import { useToast } from '../../ui/toast.ts'

const message = (e: unknown, sinon: string) =>
  e instanceof HorsLigne
    ? 'Le serveur ne répond pas. Réessaie avec du réseau.'
    : e instanceof ErreurApi
      ? e.message
      : e instanceof Error
        ? e.message
        : sinon

/** Le fuseau de l'appareil : le matin du rappel est le tien, où que tu sois. */
const fuseauIci = () => Intl.DateTimeFormat().resolvedOptions().timeZone

function Notifications({
  etat,
  demo,
  onChange,
}: {
  etat: EtatRappels['notifications']
  demo: boolean
  onChange: (e: EtatRappels) => void
}) {
  const { api } = useCompte()
  const toast = useToast()
  const [occupe, setOccupe] = useState(false)
  const possible = possibilite()

  async function activer() {
    if (demo) return toast('Exemples : rien n’est activé.')
    if (!etat.cle) return
    setOccupe(true)
    try {
      const abonnement = await abonner(etat.cle)
      if (!abonnement) {
        toast('Notifications refusées : rien n’est activé.')
        return
      }
      onChange(await api.appeler<EtatRappels>('POST', '/notifications', abonnement))
      toast('Notifications activées sur cet appareil')
    } catch (e) {
      toast(message(e, 'Pas pu activer les notifications.'))
    } finally {
      setOccupe(false)
    }
  }

  async function couper() {
    if (demo) return toast('Exemples : rien n’est coupé.')
    setOccupe(true)
    try {
      const endpoint = await desabonner().catch(() => null)
      await api.appeler('DELETE', '/notifications', endpoint ? { endpoint } : {})
      onChange(await api.appeler<EtatRappels>('GET', '/rappels'))
      toast('Notifications coupées sur cet appareil')
    } catch (e) {
      toast(message(e, 'Pas pu couper les notifications.'))
    } finally {
      setOccupe(false)
    }
  }

  async function essayer() {
    if (demo) return toast('Exemples : rien n’est envoyé.')
    setOccupe(true)
    try {
      await api.appeler('POST', '/notifications/essai')
      toast('Notification envoyée : elle arrive dans un instant')
    } catch (e) {
      toast(message(e, 'La notification n’est pas partie.'))
    } finally {
      setOccupe(false)
    }
  }

  const autres =
    etat.appareils - (etat.abonne ? 1 : 0) > 0
      ? `${pluriel(etat.appareils - (etat.abonne ? 1 : 0), 'autre appareil les reçoit', 'autres appareils les reçoivent')}.`
      : null

  if (!etat.configurees) {
    return (
      <Carte className="text-base">
        Les notifications ne sont pas réglées sur le serveur. Une fois, en SSH :{' '}
        <code className="font-mono text-[14px]">php artisan memome:cles</code>.
      </Carte>
    )
  }
  if (etat.abonne) {
    return (
      <Bandeau
        ton="vert"
        icone="ok"
        titre="Activées sur cet appareil"
        actions={
          <>
            <Bouton
              variante="secondaire"
              taille="petit"
              disabled={occupe}
              onClick={() => void essayer()}
            >
              Envoyer un essai
            </Bouton>
            <Bouton variante="texte" taille="petit" disabled={occupe} onClick={() => void couper()}>
              Couper sur cet appareil
            </Bouton>
          </>
        }
      >
        {autres}
      </Bandeau>
    )
  }
  return (
    <Carte className="grid gap-3.5 text-base">
      {possible === 'installer' ? (
        <p>
          Sur l’iPhone, installe d’abord MemoMe sur l’écran d’accueil : dans Safari, touche{' '}
          <b>Partager</b>, puis <b>Sur l’écran d’accueil</b>. Ouvre MemoMe depuis son icône et
          reviens ici (iOS 16.4 ou plus).
        </p>
      ) : possible === 'bloquees' ? (
        <p>
          Les notifications de MemoMe sont bloquées. Autorise-les dans les réglages du navigateur
          (sur l’iPhone : Réglages, Notifications, MemoMe), puis reviens ici.
        </p>
      ) : possible === 'impossible' ? (
        <p>
          Ce navigateur ne reçoit pas de notifications. L’e-mail du matin, lui, part quand même.
        </p>
      ) : (
        <>
          <p>
            Une notification chaque matin sur cet appareil, avec les mêmes échéances que l’e-mail.
          </p>
          <div>
            <Bouton taille="petit" icone="horloge" disabled={occupe} onClick={() => void activer()}>
              Activer les notifications
            </Bouton>
          </div>
        </>
      )}
      {autres && <p className="text-gris">{autres}</p>}
    </Carte>
  )
}

export function Rappels() {
  const { api } = useCompte()
  const toast = useToast()
  const serveur = useDuServeur<EtatRappels>('/rappels', rappelsDemo)
  const etat = serveur.valeur
  const idHeure = useId()

  async function changer(changes: Partial<Pick<EtatRappels, 'email' | 'heure'>>) {
    if (!etat) return
    serveur.remplacer({ ...etat, ...changes })
    if (serveur.demo) return
    try {
      serveur.remplacer(
        await api.appeler<EtatRappels>('PUT', '/rappels', { ...changes, fuseau: fuseauIci() }),
      )
    } catch (e) {
      serveur.remplacer(etat)
      toast(message(e, 'Pas pu enregistrer. Réessaie.'))
    }
  }

  return (
    <>
      <TitreEcran titre="Rappels" />
      <Explication>
        Chaque matin, les échéances du jour et celles en retard. Rien n’arrive les jours où il n’y a
        rien.
      </Explication>
      {!etat ? (
        <Carte>
          <Vide>{serveur.erreur ?? 'Chargement…'}</Vide>
        </Carte>
      ) : (
        <>
          <Section titre="L’heure">
            <Carte className="grid gap-3 text-base">
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor={idHeure} className="font-semibold">
                  Chaque matin à
                </label>
                <input
                  id={idHeure}
                  type="time"
                  step={300}
                  value={etat.heure}
                  className={cx(CLASSES_ENTREE, 'w-auto min-w-[8.5rem] tabular-nums')}
                  onChange={(e) => {
                    if (/^\d{2}:\d{2}$/.test(e.target.value))
                      void changer({ heure: e.target.value })
                  }}
                />
              </div>
              <p className="text-gris">
                {heureEnClair(etat.heure)}, heure de{' '}
                {etat.fuseau.split('/').pop()?.replaceAll('_', ' ')}.
              </p>
            </Carte>
          </Section>
          <Section titre="Par e-mail">
            <Carte className="grid gap-1 text-base">
              <CaseACocher
                libelle="M’envoyer l’e-mail du matin"
                checked={etat.email}
                onChange={(e) => void changer({ email: e.target.checked })}
              />
              <p className="text-gris">À {etat.adresse}, avec un lien vers chaque note.</p>
            </Carte>
          </Section>
          <Section titre="Notifications sur cet appareil">
            <Notifications
              etat={etat.notifications}
              demo={serveur.demo}
              onChange={serveur.remplacer}
            />
          </Section>
        </>
      )}
    </>
  )
}
