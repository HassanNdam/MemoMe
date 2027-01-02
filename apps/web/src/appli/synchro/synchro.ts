import { LISTES, type Instant, type Listes, type NomListe } from '@memome/core'
import type { DepotSynchro, Ecriture, RepereSynchro } from '../stockage/depot.ts'
import { ErreurApi, HorsLigne, type Api } from './api.ts'

/**
 * Où en est la synchronisation, pour le dire à l'écran :
 *  - local : l'appareil n'est pas connecté, tout reste sur lui ;
 *  - a-jour : tout est sur le serveur ;
 *  - envoi : des changements de l'appareil partent ;
 *  - reception : première synchronisation, les notes arrivent du serveur ;
 *  - attente : des changements partiront dans un instant ;
 *  - hors-ligne : pas de réseau, ils partiront à son retour ;
 *  - erreur : le serveur refuse ou ne répond pas, nouvel essai dans une minute.
 */
export type Phase = 'local' | 'a-jour' | 'envoi' | 'reception' | 'attente' | 'hors-ligne' | 'erreur'

export interface EtatSynchro {
  phase: Phase
  /** Les changements de l'appareil que le serveur n'a pas encore. */
  enAttente: number
  /** La dernière synchronisation réussie. */
  derniere: Instant | null
}

interface ReponseEnvoi {
  generation: number
  acceptes: number
  refuses: Partial<Listes>
  invalides: { liste: NomListe; id: string | null; raison: string }[]
}

/** Ce que le serveur répond à une restauration confirmée. */
export interface ReponseRestauration {
  generation: number
  /** La sauvegarde de l'état d'avant, faite sur le serveur juste avant de remplacer. */
  avant: { id: number; le: string }
}

interface ReponseReception extends Partial<Listes> {
  generation: number
  curseur: number
  encore: boolean
}

export interface OptionsSynchro {
  /** Vrai quand l'appareil a une session. */
  connecte: () => boolean
  /** Vrai quand le navigateur a du réseau. */
  enLigne?: () => boolean
  horloge?: () => Instant
  /** Éléments par envoi : 500 au plus côté serveur. */
  lot?: number
  /** Le temps d'attendre d'autres frappes avant d'envoyer. */
  delai?: number
  /** Le temps avant un nouvel essai après une erreur. */
  reessai?: number
}

const listesDe = (r: Partial<Listes>): Ecriture =>
  Object.fromEntries(LISTES.filter((l) => r[l]?.length).map((l) => [l, r[l]])) as Ecriture

/**
 * La synchronisation de l'appareil avec le serveur (ADR-0006). Tout s'enregistre d'abord sur
 * l'appareil ; ceci envoie la file d'envoi par lots, puis reçoit ce qui a changé ailleurs depuis
 * la dernière fois (révisions du serveur), page par page.
 *
 * Un seul échange à la fois : une demande pendant un échange en relance un juste après.
 */
export class Synchro {
  private readonly depot: DepotSynchro
  private readonly api: Api
  private readonly options: Required<OptionsSynchro>
  private etat: EtatSynchro = { phase: 'local', enAttente: 0, derniere: null }
  private readonly abonnes = new Set<() => void>()
  private enCours: Promise<void> | null = null
  private relancer = false
  private minuterie: ReturnType<typeof setTimeout> | null = null

  constructor(depot: DepotSynchro, api: Api, options: OptionsSynchro) {
    this.depot = depot
    this.api = api
    this.options = {
      enLigne: () => globalThis.navigator?.onLine ?? true,
      horloge: () => new Date().toISOString(),
      lot: 500,
      delai: 800,
      reessai: 60_000,
      ...options,
    }
  }

  /* ---------- État, pour useSyncExternalStore ---------- */

  lire = (): EtatSynchro => this.etat

  abonner = (rappel: () => void): (() => void) => {
    this.abonnes.add(rappel)
    return () => this.abonnes.delete(rappel)
  }

  private publier(changement: Partial<EtatSynchro>) {
    const suivant = { ...this.etat, ...changement }
    if (
      suivant.phase === this.etat.phase &&
      suivant.enAttente === this.etat.enAttente &&
      suivant.derniere === this.etat.derniere
    )
      return
    this.etat = suivant
    for (const rappel of this.abonnes) rappel()
  }

  /** Recompte la file d'envoi et annonce la phase qui en découle. */
  async compter(phase?: Phase): Promise<void> {
    const enAttente = await this.depot.nombreAEnvoyer()
    const base = phase ?? this.etat.phase
    if (!this.options.connecte()) return this.publier({ phase: 'local', enAttente })
    if (!this.options.enLigne()) return this.publier({ phase: 'hors-ligne', enAttente })
    const suite = base === 'a-jour' && enAttente > 0 ? 'attente' : base
    this.publier({ phase: suite, enAttente })
  }

  /* ---------- Déclencheurs ---------- */

  /** Après une écriture : attendre un instant les frappes suivantes, puis envoyer. */
  planifier = (delai = this.options.delai): void => {
    void this.compter(this.etat.phase === 'a-jour' ? 'attente' : undefined)
    this.reessayer(delai)
  }

  private reessayer(delai: number) {
    if (this.minuterie) clearTimeout(this.minuterie)
    this.minuterie = setTimeout(() => {
      this.minuterie = null
      void this.lancer()
    }, delai)
  }

  /**
   * Branche les déclencheurs : au démarrage, au retour du réseau, quand l'appli revient au
   * premier plan, et chaque minute tant qu'elle est visible (les changements de l'autre appareil).
   */
  demarrer(): () => void {
    const relancer = () => void this.lancer()
    const visible = () => {
      if (document.visibilityState === 'visible') relancer()
    }
    const horsLigne = () => void this.compter()
    addEventListener('online', relancer)
    addEventListener('offline', horsLigne)
    document.addEventListener('visibilitychange', visible)
    const chaqueMinute = setInterval(visible, 60_000)
    relancer()
    return () => {
      removeEventListener('online', relancer)
      removeEventListener('offline', horsLigne)
      document.removeEventListener('visibilitychange', visible)
      clearInterval(chaqueMinute)
      this.arreter()
    }
  }

  /** Annule l'envoi prévu. */
  arreter(): void {
    if (this.minuterie) clearTimeout(this.minuterie)
    this.minuterie = null
  }

  /* ---------- L'échange ---------- */

  /** Envoie puis reçoit. Sans session ou sans réseau, ne fait que recompter. */
  lancer(): Promise<void> {
    if (this.enCours) {
      this.relancer = true
      return this.enCours
    }
    this.enCours = (async () => {
      do {
        this.relancer = false
        await this.cycle()
      } while (this.relancer)
    })().finally(() => {
      this.enCours = null
    })
    return this.enCours
  }

  private async cycle(): Promise<void> {
    if (!this.options.connecte() || !this.options.enLigne()) return this.compter()
    // Rien à envoyer : tout ce que l'appareil a est déjà sur le serveur, il ne fait que recevoir.
    const enAttente = await this.depot.nombreAEnvoyer()
    const { curseur } = await this.depot.lireRepere()
    this.publier({
      phase: enAttente ? 'envoi' : curseur === 0 ? 'reception' : 'a-jour',
      enAttente,
    })
    try {
      await verrouiller(async () => {
        const repere = await this.envoyer(await this.depot.lireRepere())
        await this.recevoir(repere)
      })
      this.publier({ derniere: this.options.horloge() })
      await this.compter('a-jour')
      // Une écriture pendant l'échange : elle part tout de suite.
      if (this.etat.phase === 'attente') this.relancer = true
    } catch (e) {
      if (e instanceof HorsLigne) return this.compter('hors-ligne')
      // Session refusée : l'appli est verrouillée, la file attend la reconnexion.
      if (e instanceof ErreurApi && e.statut === 401) return this.compter('local')
      console.warn('Synchronisation impossible', e)
      await this.compter('erreur')
      this.reessayer(this.options.reessai)
    }
  }

  /** La file d'envoi, par lots. Renvoie le repère à jour (la génération a pu changer). */
  private async envoyer(repere: RepereSynchro): Promise<RepereSynchro> {
    for (;;) {
      const lot = await this.depot.aEnvoyer(this.options.lot)
      if (!LISTES.some((l) => lot[l]?.length)) return repere
      let reponse: ReponseEnvoi
      try {
        reponse = await this.api.appeler<ReponseEnvoi>('POST', '/sync', {
          generation: repere.generation,
          ...lot,
        })
      } catch (e) {
        // Tout a été effacé depuis un autre appareil : cet appareil efface aussi, sans rien renvoyer.
        if (e instanceof ErreurApi && e.statut === 409) {
          const generation = (e.corps as { generation?: number } | null)?.generation ?? null
          return this.effacerIci(generation)
        }
        throw e
      }
      if (reponse.invalides.length) {
        // Même règles des deux côtés : n'arrive que sur un défaut. Ils restent sur l'appareil.
        console.warn('Éléments refusés par le serveur', reponse.invalides)
      }
      await this.depot.recevoir(listesDe(reponse.refuses))
      // Les refusés et les invalides quittent aussi la file : les renvoyer ne changerait rien.
      await this.depot.envoyes(lot)
    }
  }

  /** Ce qui a changé sur le serveur depuis le repère, page par page. */
  private async recevoir(depart: RepereSynchro): Promise<void> {
    let repere = depart
    for (;;) {
      const page = await this.api.appeler<ReponseReception>('GET', `/sync?depuis=${repere.curseur}`)
      if (repere.generation !== null && page.generation !== repere.generation) {
        repere = await this.effacerIci(page.generation)
        continue
      }
      await this.depot.recevoir(listesDe(page))
      repere = { curseur: page.curseur, generation: page.generation }
      await this.depot.ecrireRepere(repere)
      if (!page.encore) return
    }
  }

  private async effacerIci(generation: number | null): Promise<RepereSynchro> {
    await this.depot.toutEffacer()
    const repere = { curseur: 0, generation }
    await this.depot.ecrireRepere(repere)
    return repere
  }

  /* ---------- Tout effacer ---------- */

  /**
   * Efface tout, partout. Connecté, il faut du réseau : le serveur efface d'abord, et chaque
   * appareil l'apprendra à sa prochaine synchronisation. Sans session, l'appareil seul.
   */
  async toutEffacer(): Promise<void> {
    this.arreter()
    await this.enCours
    if (!this.options.connecte()) {
      await this.depot.toutEffacer()
      return this.compter('local')
    }
    if (!this.options.enLigne()) throw new HorsLigne()
    const { generation } = await this.api.appeler<{ generation: number }>('DELETE', '/donnees', {
      confirmer: true,
    })
    await this.effacerIci(generation)
    await this.compter('a-jour')
  }

  /* ---------- Restaurer ---------- */

  /**
   * Remplace toutes les données par une sauvegarde (ADR-09). Ce qui attend part d'abord, pour que
   * l'état d'avant, sauvegardé par le serveur, soit complet. Le serveur remplace tout et change de
   * génération ; l'appareil efface ce qu'il a et reçoit la sauvegarde. Les autres appareils font
   * de même à leur prochaine synchronisation. Il faut du réseau.
   *
   * @param chemin  /backups/{id}/restore (sauvegarde du serveur) ou /restore (fichier)
   */
  async restaurer(
    chemin: string,
    corps: Record<string, unknown> = {},
  ): Promise<ReponseRestauration> {
    if (!this.options.connecte() || !this.options.enLigne()) throw new HorsLigne()
    await this.lancer()
    this.arreter()
    await this.enCours
    const reponse = await this.api.appeler<ReponseRestauration>('POST', chemin, {
      ...corps,
      confirmer: true,
    })
    await this.effacerIci(reponse.generation)
    await this.lancer()
    return reponse
  }
}

/** Un seul échange à la fois entre les onglets ouverts, quand le navigateur le permet. */
async function verrouiller(faire: () => Promise<void>): Promise<void> {
  const verrous = (
    globalThis.navigator as
      { locks?: { request(nom: string, f: () => Promise<void>): Promise<void> } } | undefined
  )?.locks
  if (verrous) return verrous.request('memome-synchro', faire)
  return faire()
}
