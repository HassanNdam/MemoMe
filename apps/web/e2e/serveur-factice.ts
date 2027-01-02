// Un serveur MemoMe en mémoire, pour les tests de l'appli (Vitest et Playwright) : mêmes routes
// et même règle que l'API Laravel (apps/api, Synchronisation.php), testée à part avec Pest.
//   - la version la plus récente gagne ; à égalité, le serveur garde la sienne ;
//   - chaque écriture reçoit une révision ; GET /sync?depuis=N rend ce qui est après N ;
//   - tout effacer change la génération ;
//   - sauvegardes (en clair ici : le chiffrement est testé avec Pest), restauration, raccourci,
//     Google Drive et rappels comme l'API du sprint 6.
// Aucune dépendance : il tourne aussi bien dans Node que derrière page.route().

const LISTES = ['categories', 'notes', 'budgets', 'lignes', 'dictionnaire'] as const
type Liste = (typeof LISTES)[number]
type Element = { id: string; modifieLe: string } & Record<string, unknown>

export interface Reponse {
  statut: number
  corps: unknown
}

/** Le code que le serveur factice « envoie » par e-mail, et le lien de ce même e-mail. */
export const CODE_FACTICE = '123456'
export const LIEN_FACTICE = 'lien-de-test-valable'

const trier = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(trier)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v)
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([k, x]) => [k, trier(x)]),
        )
      : v
const memeContenu = (a: unknown, b: unknown) =>
  JSON.stringify(trier(a)) === JSON.stringify(trier(b))

/** Une sauvegarde du serveur factice : ce que GET /backups en dit, et son contenu. */
interface SauvegardeFactice {
  id: number
  le: string
  declenchee: 'nuit' | 'manuelle' | 'restauration'
  taille: number
  elements: number
  serveur: 'ok' | 'echec'
  google: 'ok' | 'echec' | null
  erreur: string | null
  contenu: Record<Liste, Element[]>
}

export class ServeurFactice {
  email = 'moi@exemple.fr'
  generation = 1
  revision = 0
  /** Coupé : chaque appel échoue comme sans réseau. */
  horsLigne = false
  /** Combien d'éléments au plus par page de GET /sync. */
  page = 1000
  readonly donnees: Record<Liste, Map<string, { e: Element; revision: number }>> = {
    categories: new Map(),
    notes: new Map(),
    budgets: new Map(),
    lignes: new Map(),
    dictionnaire: new Map(),
  }
  readonly appareils = new Map<string, { id: number; nom: string; dernierUsage: string }>()
  readonly appels: string[] = []
  private prochainAppareil = 1
  /** Sprint 6 : la clé des sauvegardes est réglée, Google Drive aussi (pas encore relié). */
  cle = true
  sauvegardes: SauvegardeFactice[] = []
  google = {
    configure: true,
    relie: false,
    email: null as string | null,
    erreur: null as string | null,
  }
  raccourci: { creeLe: string; dernierUsage: string | null } | null = null
  rappels = { email: true, heure: '07:30', fuseau: 'Europe/Paris' }
  /** Les appareils abonnés aux notifications, et les notifications d'essai envoyées. */
  readonly abonnes = new Map<number, string>()
  readonly notifications: string[] = []
  private prochaineSauvegarde = 1

  /** Ouvre une session d'appareil sans passer par l'e-mail ; renvoie son jeton. */
  connecter(nom = 'Appareil de test'): { jeton: string; id: number } {
    const id = this.prochainAppareil++
    const jeton = `${id}|jeton-de-test-${id}`
    this.appareils.set(jeton, { id, nom, dernierUsage: new Date().toISOString() })
    return { jeton, id }
  }

  /** Les éléments d'une liste, tels que le serveur les garde. */
  liste(liste: Liste): Element[] {
    return [...this.donnees[liste].values()].map((x) => x.e)
  }

  traiter(methode: string, adresse: string, corps: unknown, jeton: string | null): Reponse {
    const url = new URL(adresse, 'http://memome.test')
    const chemin = url.pathname.replace(/^\/api\/v1/, '')
    this.appels.push(`${methode} ${chemin}`)
    const c = (corps ?? {}) as Record<string, unknown>

    if (methode === 'POST' && chemin === '/auth/code') {
      return {
        statut: 202,
        corps: { message: 'Si cette adresse est la tienne, un e-mail vient de partir.' },
      }
    }
    if (methode === 'POST' && chemin === '/auth/verify') {
      const bon =
        c.lien === LIEN_FACTICE ||
        (c.code === CODE_FACTICE &&
          String(c.email ?? '')
            .trim()
            .toLowerCase() === this.email)
      if (!bon) {
        const champ = c.lien ? 'lien' : 'code'
        const message = c.lien
          ? 'Ce lien n’est plus valable. Demande un nouveau code.'
          : 'Code incorrect. Encore 4 essais.'
        return { statut: 422, corps: { message, errors: { [champ]: [message] } } }
      }
      const nom = typeof c.appareil === 'string' && c.appareil ? c.appareil : 'Appareil'
      const { jeton, id } = this.connecter(nom)
      return {
        statut: 200,
        corps: { jeton, appareil: { id, nom }, compte: { email: this.email, prenom: null } },
      }
    }

    const appareil = jeton ? this.appareils.get(jeton) : undefined
    if (!appareil) return { statut: 401, corps: { message: 'Unauthenticated.' } }
    appareil.dernierUsage = new Date().toISOString()

    if (methode === 'GET' && chemin === '/me') {
      return {
        statut: 200,
        corps: { email: this.email, generation: this.generation, appareil: appareil.id },
      }
    }
    if (methode === 'GET' && chemin === '/me/devices') {
      const appareils = [...this.appareils.values()]
        .map((a) => ({
          ...a,
          creeLe: a.dernierUsage,
          expireLe: null,
          actuel: a.id === appareil.id,
        }))
        .sort((a, b) => Number(b.actuel) - Number(a.actuel))
      return { statut: 200, corps: { appareils } }
    }
    const retrait = /^\/me\/devices\/(\d+)$/.exec(chemin)
    if (methode === 'DELETE' && retrait) {
      const cle = [...this.appareils].find(([, a]) => a.id === Number(retrait[1]))?.[0]
      if (!cle) return { statut: 404, corps: { message: 'Introuvable.' } }
      this.appareils.delete(cle)
      return { statut: 204, corps: null }
    }
    if (methode === 'POST' && chemin === '/auth/logout') {
      this.appareils.delete(jeton!)
      return { statut: 204, corps: null }
    }
    if (methode === 'POST' && chemin === '/auth/docs') {
      return { statut: 200, corps: { adresse: 'http://memome.test/docs/ouvrir?signature=test' } }
    }
    if (methode === 'GET' && chemin === '/sync')
      return this.envoyer(Number(url.searchParams.get('depuis') ?? 0))
    if (methode === 'POST' && chemin === '/sync') return this.recevoir(c)
    if (methode === 'DELETE' && chemin === '/donnees') {
      if (c.confirmer !== true) return { statut: 422, corps: { message: 'Confirme l’effacement.' } }
      for (const l of LISTES) this.donnees[l].clear()
      this.generation++
      return { statut: 200, corps: { generation: this.generation } }
    }
    const sprint6 = this.sprint6(methode, chemin, c, appareil.id)
    if (sprint6) return sprint6
    return { statut: 404, corps: { message: `Route inconnue : ${methode} ${chemin}` } }
  }

  /* ---------- Sprint 6 : sauvegardes, restauration, raccourci, Google Drive, rappels ---------- */

  /** Une sauvegarde de tout le compte, comme la fait la nuit ou le bouton « Sauvegarder maintenant ». */
  sauvegarder(declenchee: SauvegardeFactice['declenchee'] = 'nuit', le = new Date().toISOString()) {
    const contenu = Object.fromEntries(LISTES.map((l) => [l, this.liste(l)])) as Record<
      Liste,
      Element[]
    >
    const s: SauvegardeFactice = {
      id: this.prochaineSauvegarde++,
      le,
      declenchee,
      taille: JSON.stringify(contenu).length,
      elements: LISTES.reduce((n, l) => n + contenu[l].length, 0),
      serveur: 'ok',
      google: this.google.relie ? 'ok' : null,
      erreur: null,
      contenu,
    }
    this.sauvegardes.unshift(s)
    return s
  }

  private decrire({ contenu: _contenu, ...s }: SauvegardeFactice) {
    return s
  }

  private compter(listes: Partial<Record<Liste, Element[]>>) {
    const vivants = (l: Liste) => (listes[l] ?? []).filter((e) => !e.supprimeLe).length
    return {
      notes: vivants('notes'),
      corbeille: (listes.notes ?? []).length - vivants('notes'),
      categories: vivants('categories'),
      budgets: vivants('budgets'),
      lignes: vivants('lignes'),
    }
  }

  private remplacer(
    contenu: Partial<Record<Liste, Element[]>>,
    confirmer: boolean,
    exporteLe: string | null,
  ): Reponse {
    const actuel = Object.fromEntries(LISTES.map((l) => [l, this.liste(l)])) as Record<
      Liste,
      Element[]
    >
    if (!confirmer) {
      return {
        statut: 200,
        corps: {
          apercu: { exporteLe, sauvegarde: this.compter(contenu), actuel: this.compter(actuel) },
        },
      }
    }
    const avant = this.sauvegarder('restauration')
    for (const l of LISTES) this.donnees[l].clear()
    this.generation++
    for (const l of LISTES) {
      for (const e of contenu[l] ?? []) this.donnees[l].set(e.id, { e, revision: ++this.revision })
    }
    return { statut: 200, corps: { generation: this.generation, avant: this.decrire(avant) } }
  }

  private sprint6(
    methode: string,
    chemin: string,
    c: Record<string, unknown>,
    appareil: number,
  ): Reponse | null {
    const rappels = () => ({
      statut: 200,
      corps: {
        ...this.rappels,
        adresse: this.email,
        notifications: {
          configurees: true,
          cle: 'BCle-publique-factice',
          abonne: this.abonnes.has(appareil),
          appareils: this.abonnes.size,
        },
      },
    })
    if (methode === 'GET' && chemin === '/backups') {
      return {
        statut: 200,
        corps: {
          cle: this.cle,
          heure: '03:00',
          sauvegardes: this.sauvegardes.map((s) => this.decrire(s)),
          google: { ...this.google, dossier: 'MemoMe' },
          raccourci: {
            actif: this.raccourci !== null,
            creeLe: this.raccourci?.creeLe ?? null,
            dernierUsage: this.raccourci?.dernierUsage ?? null,
          },
        },
      }
    }
    if (methode === 'POST' && chemin === '/backups') {
      if (!this.cle)
        return { statut: 500, corps: { message: 'La clé des sauvegardes n’est pas réglée.' } }
      return { statut: 201, corps: this.decrire(this.sauvegarder('manuelle')) }
    }
    const restauration = /^\/backups\/(\d+)\/restore$/.exec(chemin)
    if (methode === 'POST' && restauration) {
      const s = this.sauvegardes.find((x) => x.id === Number(restauration[1]))
      if (!s) return { statut: 404, corps: { message: 'Introuvable.' } }
      return this.remplacer(s.contenu, c.confirmer === true, s.le)
    }
    if (methode === 'POST' && chemin === '/restore') {
      let lu: Record<string, unknown> | null = null
      try {
        lu = JSON.parse(String(c.fichier ?? '')) as Record<string, unknown>
      } catch {
        lu = null
      }
      if (!lu || lu.format !== 'memome' || lu.version !== 1) {
        return { statut: 422, corps: { message: 'Ce fichier n’est pas une sauvegarde de MemoMe.' } }
      }
      return this.remplacer(
        lu as Partial<Record<Liste, Element[]>>,
        c.confirmer === true,
        (lu.exporteLe as string) ?? null,
      )
    }
    if (methode === 'POST' && chemin === '/google') {
      // Le va-et-vient par la page de Google est simulé : Google a dit oui, retour dans l'appli.
      this.google = { ...this.google, relie: true, email: this.email, erreur: null }
      return { statut: 200, corps: { adresse: '/reglages/sauvegardes?google=relie' } }
    }
    if (methode === 'DELETE' && chemin === '/google') {
      this.google = { ...this.google, relie: false, email: null, erreur: null }
      return { statut: 204, corps: null }
    }
    if (methode === 'POST' && chemin === '/raccourci') {
      this.raccourci = { creeLe: new Date().toISOString(), dernierUsage: null }
      return {
        statut: 201,
        corps: {
          jeton: '9|jeton-du-raccourci-factice',
          adresse: 'http://memome.test/api/v1/export/ios',
        },
      }
    }
    if (methode === 'DELETE' && chemin === '/raccourci') {
      this.raccourci = null
      return { statut: 204, corps: null }
    }
    if (methode === 'GET' && chemin === '/rappels') return rappels()
    if (methode === 'PUT' && chemin === '/rappels') {
      if (typeof c.email === 'boolean') this.rappels.email = c.email
      if (typeof c.heure === 'string') this.rappels.heure = c.heure
      if (typeof c.fuseau === 'string') this.rappels.fuseau = c.fuseau
      return rappels()
    }
    if (methode === 'POST' && chemin === '/notifications') {
      this.abonnes.set(appareil, String(c.endpoint ?? ''))
      return { ...rappels(), statut: 201 }
    }
    if (methode === 'DELETE' && chemin === '/notifications') {
      this.abonnes.delete(appareil)
      return { statut: 204, corps: null }
    }
    if (methode === 'POST' && chemin === '/notifications/essai') {
      if (!this.abonnes.has(appareil))
        return { statut: 422, corps: { message: 'La notification n’est pas partie.' } }
      this.notifications.push('Les notifications marchent')
      return { statut: 200, corps: { recues: 1 } }
    }
    return null
  }

  private recevoir(c: Record<string, unknown>): Reponse {
    if (c.generation != null && c.generation !== this.generation) {
      return { statut: 409, corps: { message: 'Tout a été effacé.', generation: this.generation } }
    }
    let acceptes = 0
    const refuses: Partial<Record<Liste, Element[]>> = {}
    for (const l of LISTES) {
      for (const e of (c[l] ?? []) as Element[]) {
        const present = this.donnees[l].get(e.id)
        if (!present || e.modifieLe > present.e.modifieLe) {
          this.donnees[l].set(e.id, { e, revision: ++this.revision })
          acceptes++
        } else if (!memeContenu(present.e, e)) {
          ;(refuses[l] ??= []).push(present.e)
        }
      }
    }
    return { statut: 200, corps: { generation: this.generation, acceptes, refuses, invalides: [] } }
  }

  private envoyer(depuis: number): Reponse {
    const tout = LISTES.flatMap((l) =>
      [...this.donnees[l].values()].filter((x) => x.revision > depuis).map((x) => ({ l, ...x })),
    ).sort((a, b) => a.revision - b.revision)
    const pris = tout.slice(0, this.page)
    const corps: Record<string, unknown> = {
      generation: this.generation,
      curseur: pris.at(-1)?.revision ?? depuis,
      encore: tout.length > this.page,
    }
    for (const l of LISTES) corps[l] = pris.filter((x) => x.l === l).map((x) => x.e)
    return { statut: 200, corps }
  }
}
