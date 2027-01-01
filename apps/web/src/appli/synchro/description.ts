import type { NomIcone } from '../../ui/Icone.tsx'
import type { EtatSynchro } from './synchro.ts'

/** « 1 changement partira », « 3 changements partiront » */
const partiront = (n: number) => (n === 1 ? '1 changement partira' : `${n} changements partiront`)

/** Ce qu'on dit de la synchronisation : une icône, une phrase complète et sa version courte. */
export function decrireSynchro(
  e: EtatSynchro,
  demo = false,
): { icone: NomIcone; texte: string; court: string } {
  if (demo)
    return { icone: 'appareil', texte: 'Exemples : rien n’est enregistré', court: 'Exemples' }
  switch (e.phase) {
    case 'a-jour':
      return {
        icone: 'nuage',
        texte: 'Enregistré dans ton compte, sur tous tes appareils',
        court: 'Enregistré',
      }
    case 'envoi':
    case 'attente':
      return {
        icone: 'nuage',
        texte: 'Enregistré sur cet appareil, envoi en cours',
        court: 'Envoi…',
      }
    case 'reception':
      return { icone: 'nuage', texte: 'Réception de tes notes…', court: 'Réception…' }
    case 'hors-ligne':
      return e.enAttente
        ? {
            icone: 'horsLigne',
            texte: `Hors connexion : ${partiront(e.enAttente)} au retour du réseau`,
            court: `${e.enAttente} en attente`,
          }
        : {
            icone: 'horsLigne',
            texte: 'Hors connexion : tout reste sur cet appareil',
            court: 'Hors connexion',
          }
    case 'erreur':
      return {
        icone: 'alerte',
        texte:
          'Le serveur ne répond pas. Tes changements restent sur cet appareil, nouvel essai dans une minute.',
        court: 'Pas envoyé',
      }
    case 'local':
      return {
        icone: 'appareil',
        texte: 'Enregistré sur cet appareil uniquement',
        court: 'Sur cet appareil',
      }
  }
}
