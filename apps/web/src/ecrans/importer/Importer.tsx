import { useNavigate, useSearchParams } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { useBientot } from '../../appli/bientot.ts'
import { Focus } from '../../mise-en-page/Focus.tsx'
import { Bouton, BoutonRond } from '../../ui/Bouton.tsx'
import { Groupe, Rang } from '../../ui/Surfaces.tsx'

const CONTENUS = {
  notes: {
    titre: 'Importer tes notes',
    intro:
      'Depuis le prototype : un export, puis cet import. Les doublons sont fusionnés en une seule note, qui indique d’où elle vient.',
    elements: [
      [
        'Tes notes',
        'Rangées dans leurs catégories, avec leurs échéances, leurs cases et leur statut',
      ],
      ['Tes budgets', 'Les lignes de chaque mois, classées dans les 5 groupes de dépenses'],
      ['Ton dictionnaire', 'Les libellés que tu as déjà classés, pour ranger seul ce que tu tapes'],
    ],
    bouton: 'Importer mes notes',
  },
  archives: {
    titre: 'Importer tes archives',
    intro:
      'Tes anciennes notes, pour les garder sous la main sans encombrer tes catégories. Tout va dans la catégorie Archives, en lecture seule.',
    elements: [
      ['Tes notes de dépenses', 'Telles que tu les avais écrites, année par année'],
      ['Tes notes de projets', 'Ta note du téléphone et ton tableau d’objectifs d’origine'],
      ['Tes anciens budgets', 'Les lignes classées en 5 groupes, mois par mois, et cherchables'],
    ],
    bouton: 'Importer les archives',
  },
} as const

export function Importer() {
  const [params] = useSearchParams()
  const naviguer = useNavigate()
  const bientot = useBientot()
  const type = params.get('type') === 'archives' ? 'archives' : 'notes'
  const c = CONTENUS[type]
  return (
    <Focus
      entete={<BoutonRond icone="gauche" etiquette="Retour" onClick={() => naviguer(A.accueil)} />}
      pied={<Bouton onClick={() => bientot(c.bouton, 5)}>{c.bouton}</Bouton>}
    >
      <title>{`${c.titre} · MemoMe`}</title>
      <h1 className="text-[1.9rem] leading-[1.15] font-bold">{c.titre}</h1>
      <p>{c.intro}</p>
      <Groupe liste>
        {c.elements.map(([titre, detail]) => (
          <Rang key={titre} titre={titre} detail={detail} detailLibre />
        ))}
      </Groupe>
      <p className="text-base text-gris">
        Relancer l’import remplace ce qui a été importé, sans doublons.
      </p>
    </Focus>
  )
}
