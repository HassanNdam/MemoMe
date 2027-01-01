import { useCompte, useEtatSynchro } from '../appli/compte.ts'
import { useDonnees } from '../appli/donnees.ts'
import { decrireSynchro } from '../appli/synchro/description.ts'
import { Icone } from '../ui/Icone.tsx'
import { cx } from '../ui/cx.ts'

/** La ligne d'état en bas de l'accueil et dans les réglages, comme dans le prototype. */
export function LigneSynchro({ className }: { className?: string }) {
  const d = useDonnees()
  const { icone, texte } = decrireSynchro(useEtatSynchro(), d.demo)
  return (
    <p
      className={cx('flex items-start gap-2 text-base text-gris', className)}
      data-synchro={useEtatSynchro().phase}
    >
      <Icone nom={icone} className="mt-0.5 size-[18px] flex-none" />
      <span>{texte}</span>
    </p>
  )
}

/** L'état en deux mots, dans la barre du haut et le menu : « Enregistré », « Envoi… ». */
export function EtatCourt({ className }: { className?: string }) {
  const d = useDonnees()
  const etat = useEtatSynchro()
  const { session } = useCompte()
  const { icone, texte, court } = decrireSynchro(etat, d.demo)
  // Les tests et l'appli sans compte n'ont rien à annoncer.
  if (!session && !d.demo) return null
  return (
    <span
      title={texte}
      className={cx(
        'inline-flex items-center gap-1.5 text-mini whitespace-nowrap text-gris',
        className,
      )}
    >
      <Icone nom={icone} className="size-4 flex-none" />
      <span aria-hidden="true">{court}</span>
      <span className="sr-only">{texte}</span>
    </span>
  )
}
