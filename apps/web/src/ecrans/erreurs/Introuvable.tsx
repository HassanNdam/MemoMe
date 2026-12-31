import { A } from '../../appli/adresses.ts'
import { LienBouton } from '../../ui/Bouton.tsx'
import { Icone } from '../../ui/Icone.tsx'

/** Page introuvable, dans la coquille : le menu reste là pour repartir. */
export function Introuvable({
  quoi = 'Cette adresse ne mène à aucun écran de MemoMe.',
}: {
  quoi?: string
}) {
  return (
    <div className="grid justify-items-start gap-4 pt-[6vh]">
      <title>Page introuvable · MemoMe</title>
      <span className="grid size-14 place-items-center rounded-full bg-accent-pale text-accent-texte">
        <Icone nom="notes" className="size-7" />
      </span>
      <h1 className="text-[clamp(1.75rem,4.4vw,2.3rem)] leading-[1.1] font-bold">
        Page introuvable
      </h1>
      <p className="max-w-[52ch] text-gris">
        {quoi} Elle a peut-être été déplacée, ou le lien est incomplet.
      </p>
      <LienBouton to={A.accueil} icone="maison">
        Retour à l’accueil
      </LienBouton>
    </div>
  )
}
