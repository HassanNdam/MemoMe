import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { retourSur } from '../../appli/adresses.ts'
import { useCompte } from '../../appli/compte.ts'
import { useEnLigne } from '../../appli/en-ligne.ts'
import { nomDeCetAppareil } from '../../appli/synchro/appareil.ts'
import { ErreurApi, HorsLigne } from '../../appli/synchro/api.ts'
import { Focus } from '../../mise-en-page/Focus.tsx'
import { Bouton } from '../../ui/Bouton.tsx'
import { Champ } from '../../ui/Champs.tsx'
import { Icone } from '../../ui/Icone.tsx'
import { Logo } from '../../ui/Logo.tsx'

interface ReponseVerification {
  jeton: string
  appareil: { id: number; nom: string }
  compte: { email: string }
}

/** Ce qu'on dit quand l'appel échoue : le message du serveur, ou l'absence de réseau. */
function expliquer(e: unknown): string {
  if (e instanceof HorsLigne) return 'Le serveur ne répond pas. Vérifie le réseau et réessaie.'
  if (e instanceof ErreurApi) return e.message
  return 'Quelque chose a coincé. Réessaie.'
}

/**
 * Connexion sans mot de passe (ADR-0006) : ton adresse, puis le code reçu par e-mail, ou le lien
 * du même e-mail touché sur cet appareil. La session dure un an.
 */
export function Connexion() {
  const { session, connecter, api } = useCompte()
  const enLigne = useEnLigne()
  const [params] = useSearchParams()
  const retour = retourSur(params.get('retour'))
  const lien = params.get('lien')
  const [etape, setEtape] = useState<'adresse' | 'code'>('adresse')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [parLien, setParLien] = useState(!!lien)
  const lienEssaye = useRef(false)
  const champCode = useRef<HTMLInputElement>(null)

  async function verifier(corps: { lien: string } | { email: string; code: string }) {
    setOccupe(true)
    setErreur(null)
    try {
      const r = await api.appeler<ReponseVerification>('POST', '/auth/verify', {
        ...corps,
        appareil: nomDeCetAppareil(),
      })
      connecter({
        jeton: r.jeton,
        email: r.compte.email,
        appareilId: r.appareil.id,
        appareil: r.appareil.nom,
      })
    } catch (e) {
      setErreur(expliquer(e))
      setParLien(false)
      if ('code' in corps) {
        setCode('')
        champCode.current?.focus()
      }
    } finally {
      setOccupe(false)
    }
  }

  // Le lien de l'e-mail ouvre cette page avec ?lien=… : la connexion se fait toute seule, une fois.
  const verifierLien = useEffectEvent((l: string) => void verifier({ lien: l }))
  useEffect(() => {
    if (!lien || lienEssaye.current || session) return
    lienEssaye.current = true
    verifierLien(lien)
  }, [lien, session])

  useEffect(() => {
    if (etape === 'code') champCode.current?.focus()
  }, [etape])

  if (session) return <Navigate to={retour} replace />

  async function demanderCode(e?: FormEvent) {
    e?.preventDefault()
    setOccupe(true)
    setErreur(null)
    try {
      await api.appeler('POST', '/auth/code', { email: email.trim() })
      setCode('')
      setEtape('code')
    } catch (err) {
      setErreur(expliquer(err))
    } finally {
      setOccupe(false)
    }
  }

  function envoyerCode(e?: FormEvent) {
    e?.preventDefault()
    if (/^\d{6}$/.test(code)) void verifier({ email: email.trim(), code })
  }

  const bouton =
    etape === 'adresse' ? (
      <Bouton type="submit" form="connexion" disabled={!enLigne || occupe || parLien}>
        {occupe ? 'Envoi…' : 'Recevoir mon code'}
      </Bouton>
    ) : (
      <Bouton type="submit" form="connexion" disabled={!enLigne || occupe || code.length !== 6}>
        {occupe ? 'Vérification…' : 'Me connecter'}
      </Bouton>
    )

  return (
    <Focus
      entete={
        <span className="inline-flex items-center gap-2 pl-2 font-titre text-[1.3rem] leading-none font-bold tracking-[-0.02em]">
          <Logo className="size-[26px]" />
          MemoMe
        </span>
      }
      pied={bouton}
    >
      <form
        id="connexion"
        noValidate={etape === 'code'}
        className="mx-auto grid w-full max-w-[440px] gap-[18px] pt-[8vh]"
        onSubmit={etape === 'adresse' ? demanderCode : envoyerCode}
      >
        <title>Connexion · MemoMe</title>
        <h1 className="text-[2rem] leading-[1.1] font-bold">
          {etape === 'adresse' ? 'Connexion' : 'Ton code'}
        </h1>
        {parLien ? (
          <p role="status" className="text-gris">
            Connexion avec le lien de l’e-mail…
          </p>
        ) : etape === 'adresse' ? (
          <>
            <p className="text-gris">
              Un seul compte : le tien. Pas de mot de passe, un code par e-mail.
            </p>
            <Champ
              libelle="Ton adresse e-mail"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              erreur={erreur}
              onChange={(e) => setEmail(e.target.value)}
            />
          </>
        ) : (
          <>
            <p className="text-gris">
              Si <strong className="text-encre">{email.trim()}</strong> est l’adresse de ton compte,
              un e-mail vient de partir. Tape le code à 6 chiffres, ou touche le lien de l’e-mail
              sur cet appareil. Il est valable 10 minutes.
            </p>
            <p className="text-base text-gris">
              Rien après une minute ? Vérifie l’adresse et les indésirables, puis « Renvoyer un code
              ».
            </p>
            <Champ
              ref={champCode}
              libelle="Code à 6 chiffres"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              erreur={erreur}
              className="[&_input]:text-[1.6rem] [&_input]:tracking-[0.3em] [&_input]:tabular-nums"
              onChange={(e) => {
                const chiffres = e.target.value.replace(/\D/g, '').slice(0, 6)
                setCode(chiffres)
                // Le sixième chiffre tapé (ou le code collé d'un coup) suffit : pas besoin du bouton.
                if (chiffres.length === 6 && !occupe)
                  void verifier({ email: email.trim(), code: chiffres })
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Bouton
                type="button"
                variante="texte"
                taille="petit"
                disabled={occupe || !enLigne}
                onClick={() => void demanderCode()}
              >
                Renvoyer un code
              </Bouton>
              <Bouton
                type="button"
                variante="texte"
                taille="petit"
                onClick={() => {
                  setEtape('adresse')
                  setErreur(null)
                }}
              >
                Changer d’adresse
              </Bouton>
            </div>
          </>
        )}
        {!enLigne && (
          <p role="status" className="flex items-start gap-2 text-base text-gris">
            <Icone nom="horsLigne" className="mt-0.5 size-[18px]" />
            Hors connexion : il faut du réseau pour recevoir le code. Tes notes restent sur cet
            appareil.
          </p>
        )}
        {parLien === false && lien && erreur && etape === 'adresse' && (
          <p className="text-base text-gris">Tape ton adresse pour recevoir un nouveau code.</p>
        )}
      </form>
    </Focus>
  )
}
