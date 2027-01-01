// Un serveur MemoMe en mémoire, pour les tests de l'appli (Vitest et Playwright) : mêmes routes
// et même règle que l'API Laravel (apps/api, Synchronisation.php), testée à part avec Pest.
//   - la version la plus récente gagne ; à égalité, le serveur garde la sienne ;
//   - chaque écriture reçoit une révision ; GET /sync?depuis=N rend ce qui est après N ;
//   - tout effacer change la génération.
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
    return { statut: 404, corps: { message: `Route inconnue : ${methode} ${chemin}` } }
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
