import type { Jour } from '@memome/core'
import { pluriel } from '../../appli/mois.ts'
import { instantEnClair, type Apercu, type Comptes } from '../../appli/sauvegardes.ts'
import { Bouton } from '../../ui/Bouton.tsx'
import { Icone } from '../../ui/Icone.tsx'
import { Modale } from '../../ui/Modale.tsx'
import { cx } from '../../ui/cx.ts'

const RANGS: [keyof Comptes, string][] = [
  ['notes', 'Notes'],
  ['corbeille', 'Dans la corbeille'],
  ['categories', 'Catégories'],
  ['budgets', 'Budgets'],
  ['lignes', 'Lignes de budget'],
]

/** La sauvegarde à restaurer : une du serveur, ou un fichier choisi sur l'appareil. */
export type Source = { type: 'serveur'; id: number; le: string } | { type: 'fichier'; nom: string }

/**
 * L'aperçu avant de remplacer : ce que la sauvegarde contient face à ce que MemoMe contient
 * aujourd'hui, et ce qui se passe en confirmant.
 */
export function ModaleRestauration({
  source,
  apercu,
  erreur,
  occupe,
  aujourdhui,
  onFermer,
  onConfirmer,
}: {
  source: Source | null
  apercu: Apercu | null
  erreur: string | null
  occupe: boolean
  aujourdhui: Jour
  onFermer: () => void
  onConfirmer: () => void
}) {
  const quand =
    source?.type === 'serveur'
      ? instantEnClair(source.le, aujourdhui)
      : apercu?.exporteLe
        ? instantEnClair(apercu.exporteLe, aujourdhui)
        : null
  return (
    <Modale
      titre="Remplacer tes données par cette sauvegarde ?"
      ouverte={source !== null}
      onFermer={onFermer}
      actions={
        <>
          <Bouton variante="secondaire" taille="petit" onClick={onFermer}>
            Annuler
          </Bouton>
          <Bouton
            variante="danger"
            taille="petit"
            disabled={!apercu || occupe}
            onClick={onConfirmer}
          >
            {occupe ? 'Restauration…' : 'Remplacer mes données'}
          </Bouton>
        </>
      }
    >
      <div className="grid gap-3.5 text-base">
        <p className="text-gris">
          {source?.type === 'fichier' ? `Fichier ${source.nom}` : 'Sauvegarde du serveur'}
          {quand && `, faite ${quand}`}.
        </p>
        {erreur ? (
          <p role="alert" className="flex items-start gap-2 text-erreur">
            <Icone nom="alerte" className="mt-0.5 size-[18px] flex-none" />
            {erreur}
          </p>
        ) : !apercu ? (
          <p className="text-gris">Lecture de la sauvegarde…</p>
        ) : (
          <>
            <table className="w-full border-collapse text-left tabular-nums">
              <caption className="sr-only">
                Ce que la sauvegarde contient, face à aujourd’hui
              </caption>
              <thead>
                <tr className="text-petit text-gris">
                  <th scope="col" className="py-1.5 font-medium">
                    <span className="sr-only">Élément</span>
                  </th>
                  <th scope="col" className="py-1.5 text-right font-medium">
                    Aujourd’hui
                  </th>
                  <th scope="col" className="py-1.5 pl-3 text-right font-medium">
                    Sauvegarde
                  </th>
                </tr>
              </thead>
              <tbody>
                {RANGS.map(([cle, libelle]) => {
                  const change = apercu.actuel[cle] !== apercu.sauvegarde[cle]
                  return (
                    <tr key={cle} className="border-t border-ligne">
                      <th scope="row" className="py-2 font-normal">
                        {libelle}
                      </th>
                      <td className="py-2 text-right text-gris">
                        {apercu.actuel[cle].toLocaleString('fr-FR')}
                      </td>
                      <td
                        className={cx(
                          'py-2 pl-3 text-right',
                          change ? 'font-bold text-encre' : 'text-gris',
                        )}
                      >
                        {apercu.sauvegarde[cle].toLocaleString('fr-FR')}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p>
              Tout ce que MemoMe contient aujourd’hui est d’abord sauvegardé sur le serveur : tu
              pourras y revenir. Tes autres appareils recevront la sauvegarde à leur prochaine
              synchronisation.
            </p>
            {apercu.sauvegarde.notes < apercu.actuel.notes && (
              <p className="flex items-start gap-2 rounded-moyen bg-accent-pale p-3">
                <Icone nom="alerte" className="mt-0.5 size-[18px] flex-none text-accent-texte" />
                <span>
                  {pluriel(
                    apercu.actuel.notes - apercu.sauvegarde.notes,
                    'note d’aujourd’hui n’est',
                    'notes d’aujourd’hui ne sont',
                  )}{' '}
                  pas dans cette sauvegarde.
                </span>
              </p>
            )}
          </>
        )}
      </div>
    </Modale>
  )
}
