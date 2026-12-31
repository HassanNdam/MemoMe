import { TAUX_FCFA_PAR_EURO } from '@memome/core'
import { useEffect, useState } from 'react'
import { Logo } from './Logo.tsx'

type Sante =
  | { etat: 'attente' }
  | { etat: 'repond'; version: string; database: string }
  | { etat: 'injoignable' }

type Ligne = { libelle: string; valeur: string; ton: 'ok' | 'erreur' | 'neutre' }

function lignes(sante: Sante): Ligne[] {
  const api: Ligne =
    sante.etat === 'attente'
      ? { libelle: 'API', valeur: 'Vérification…', ton: 'neutre' }
      : sante.etat === 'injoignable'
        ? { libelle: 'API', valeur: 'Injoignable', ton: 'erreur' }
        : { libelle: 'API', valeur: `En ligne · ${sante.version}`, ton: 'ok' }

  const base: Ligne =
    sante.etat !== 'repond'
      ? { libelle: 'Base de données', valeur: '—', ton: 'neutre' }
      : sante.database === 'ok'
        ? { libelle: 'Base de données', valeur: 'Connectée', ton: 'ok' }
        : { libelle: 'Base de données', valeur: 'Erreur', ton: 'erreur' }

  const taux = TAUX_FCFA_PAR_EURO.toLocaleString('fr-FR', { maximumFractionDigits: 3 })

  return [
    { libelle: 'Appli web', valeur: 'Prête', ton: 'ok' },
    api,
    base,
    { libelle: 'Cœur partagé', valeur: `1 € = ${taux} FCFA`, ton: 'neutre' },
  ]
}

const TONS: Record<Ligne['ton'], string> = {
  ok: 'bg-succes-pale text-succes',
  erreur: 'bg-erreur-pale text-erreur',
  neutre: 'text-gris',
}

export default function App() {
  const [sante, setSante] = useState<Sante>({ etat: 'attente' })

  useEffect(() => {
    const arret = new AbortController()
    fetch('/api/v1/health', { signal: arret.signal, headers: { Accept: 'application/json' } })
      .then((reponse) => reponse.json())
      .then((d: { version: string; database: string }) =>
        setSante({ etat: 'repond', version: d.version, database: d.database }),
      )
      .catch(() => {
        if (!arret.signal.aborted) setSante({ etat: 'injoignable' })
      })
    return () => arret.abort()
  }, [])

  return (
    <div className="min-h-dvh px-5 pt-[max(24px,env(safe-area-inset-top))] pb-10">
      <header className="mx-auto flex max-w-xl items-center gap-2 font-titre text-[17px] font-semibold">
        <Logo className="size-6" />
        MemoMe
      </header>

      <main className="mx-auto mt-14 max-w-xl">
        <h1 className="text-[2rem] leading-tight font-bold">Bonjour MemoMe</h1>
        <p className="mt-2 text-gris">
          Le socle de la version hébergée est en place. Les écrans du prototype arrivent au
          sprint&nbsp;2.
        </p>

        <ul className="mt-8 overflow-hidden rounded-grand border border-ligne bg-surface">
          {lignes(sante).map((ligne) => (
            <li
              key={ligne.libelle}
              className="flex min-h-14 items-center justify-between gap-4 border-b border-ligne px-4 text-base last:border-b-0"
            >
              <span>{ligne.libelle}</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-sm font-medium tabular-nums ${TONS[ligne.ton]}`}
              >
                {ligne.valeur}
              </span>
            </li>
          ))}
        </ul>
      </main>
    </div>
  )
}
