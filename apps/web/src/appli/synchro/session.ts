/** L'appareil connecté : son jeton (un an), le compte et le nom que l'appareil porte sur le serveur. */
export interface Session {
  jeton: string
  email: string
  appareilId: number
  appareil: string
}

/** Le strict nécessaire de localStorage, pour pouvoir le remplacer dans les tests. */
export type StockageSession = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface MagasinSession {
  lire(): Session | null
  ecrire(s: Session | null): void
  abonner(rappel: () => void): () => void
}

const CLE = 'memome-session'

/**
 * La session de l'appareil, gardée dans localStorage : l'appli installée la retrouve à chaque
 * ouverture, et un autre onglet apprend aussitôt une connexion ou une déconnexion.
 */
export function creerMagasinSession(
  stockage: StockageSession | undefined = lireStockage(),
  cle = CLE,
): MagasinSession {
  const abonnes = new Set<() => void>()
  let brut: string | null = null
  let lue: Session | null = null
  const lire = (): Session | null => {
    let actuel: string | null = null
    try {
      actuel = stockage?.getItem(cle) ?? null
    } catch {
      return null
    }
    if (actuel !== brut) {
      brut = actuel
      try {
        const s = actuel ? (JSON.parse(actuel) as Session) : null
        lue = s && typeof s.jeton === 'string' && s.jeton ? s : null
      } catch {
        lue = null
      }
    }
    return lue
  }
  const prevenir = () => {
    for (const rappel of abonnes) rappel()
  }
  return {
    lire,
    ecrire(s) {
      try {
        if (s) stockage?.setItem(cle, JSON.stringify(s))
        else stockage?.removeItem(cle)
      } catch {
        // Stockage bloqué : la session ne survivra pas à la fermeture, rien de plus.
      }
      prevenir()
    },
    abonner(rappel) {
      abonnes.add(rappel)
      const autreOnglet = (e: StorageEvent) => {
        if (e.key === cle) rappel()
      }
      globalThis.addEventListener?.('storage', autreOnglet)
      return () => {
        abonnes.delete(rappel)
        globalThis.removeEventListener?.('storage', autreOnglet)
      }
    },
  }
}

function lireStockage(): StockageSession | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}
