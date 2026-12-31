import { useState } from 'react'
import { useBientot } from '../../appli/bientot.ts'
import { useEnLigne } from '../../appli/en-ligne.ts'
import { Focus } from '../../mise-en-page/Focus.tsx'
import { Bouton } from '../../ui/Bouton.tsx'
import { Champ } from '../../ui/Champs.tsx'
import { Icone } from '../../ui/Icone.tsx'
import { Logo } from '../../ui/Logo.tsx'

/**
 * Connexion sans mot de passe (ADR-0006) : ton adresse, puis le lien ou le code reçus dans le même e-mail.
 * L'envoi arrive au sprint 5 (s5-1).
 */
export function Connexion() {
  const bientot = useBientot()
  const enLigne = useEnLigne()
  const [email, setEmail] = useState('')
  return (
    <Focus
      entete={
        <span className="inline-flex items-center gap-2 pl-2 font-titre text-[1.3rem] leading-none font-bold tracking-[-0.02em]">
          <Logo className="size-[26px]" />
          MemoMe
        </span>
      }
      pied={
        <Bouton type="submit" form="connexion" disabled={!enLigne}>
          Recevoir mon code
        </Bouton>
      }
    >
      <form
        id="connexion"
        className="mx-auto grid w-full max-w-[440px] gap-[18px] pt-[8vh]"
        onSubmit={(e) => {
          e.preventDefault()
          bientot('Recevoir un code', 5)
        }}
      >
        <title>Connexion · MemoMe</title>
        <h1 className="text-[2rem] leading-[1.1] font-bold">Connexion</h1>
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
          onChange={(e) => setEmail(e.target.value)}
        />
        {!enLigne && (
          <p role="status" className="flex items-start gap-2 text-base text-gris">
            <Icone nom="horsLigne" className="mt-0.5 size-[18px]" />
            Hors connexion : il faut du réseau pour recevoir le code. Tes notes restent sur cet
            appareil.
          </p>
        )}
      </form>
    </Focus>
  )
}
