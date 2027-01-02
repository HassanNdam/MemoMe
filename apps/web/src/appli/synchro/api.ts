/** Le serveur ne répond pas : pas de réseau, ou l'API est arrêtée. Les données restent sur l'appareil. */
export class HorsLigne extends Error {
  constructor() {
    super('Le serveur ne répond pas.')
    this.name = 'HorsLigne'
  }
}

/** L'API a répondu, mais par un refus : code faux, session fermée, envoi refusé… */
export class ErreurApi extends Error {
  readonly statut: number
  readonly corps: unknown
  constructor(statut: number, corps: unknown) {
    super(messageDe(corps) ?? `Erreur ${statut}`)
    this.name = 'ErreurApi'
    this.statut = statut
    this.corps = corps
  }
}

/** Le premier message lisible d'une réponse de Laravel : l'erreur d'un champ, sinon le message. */
function messageDe(corps: unknown): string | null {
  if (!corps || typeof corps !== 'object') return null
  const { errors, message } = corps as { errors?: Record<string, string[]>; message?: string }
  const premier = errors && Object.values(errors).flat()[0]
  return premier ?? message ?? null
}

export type Methode = 'GET' | 'POST' | 'PUT' | 'DELETE'

export interface Api {
  appeler<T>(methode: Methode, chemin: string, corps?: unknown): Promise<T>
}

export interface OptionsApi {
  /** Le jeton de l'appareil, s'il est connecté. */
  jeton: () => string | null
  /** Le serveur ne reconnaît plus le jeton (appareil déconnecté à distance, jeton expiré). */
  surRefus?: () => void
  /** /api/v1 : l'appli et l'API partagent la même adresse (ADR-0002). */
  base?: string
  fetch?: typeof fetch
}

/** Les appels à l'API de MemoMe, avec le jeton de l'appareil. */
export function creerApi({
  jeton,
  surRefus,
  base = '/api/v1',
  fetch: chercher = (...a) => fetch(...a),
}: OptionsApi): Api {
  return {
    async appeler<T>(methode: Methode, chemin: string, corps?: unknown): Promise<T> {
      const j = jeton()
      let reponse: Response
      try {
        reponse = await chercher(`${base}${chemin}`, {
          method: methode,
          headers: {
            Accept: 'application/json',
            ...(corps === undefined ? {} : { 'Content-Type': 'application/json' }),
            ...(j ? { Authorization: `Bearer ${j}` } : {}),
          },
          body: corps === undefined ? undefined : JSON.stringify(corps),
        })
      } catch {
        throw new HorsLigne()
      }
      // Pas de réponse de Laravel (serveur arrêté, page de maintenance) : comme hors connexion.
      if (reponse.status === 502 || reponse.status === 503 || reponse.status === 504) {
        throw new HorsLigne()
      }
      const texte = await reponse.text()
      let lu: unknown = null
      try {
        lu = texte ? JSON.parse(texte) : null
      } catch {
        throw new HorsLigne()
      }
      if (reponse.status === 401 && j) surRefus?.()
      if (!reponse.ok) throw new ErreurApi(reponse.status, lu)
      return lu as T
    },
  }
}
