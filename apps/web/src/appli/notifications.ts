/*
 * Les notifications web de l'appareil (Push API). Sur l'iPhone, elles demandent MemoMe installé sur
 * l'écran d'accueil (iOS 16.4 et plus) : dans Safari, le navigateur ne les propose pas.
 */

export type Possibilite =
  /** Ce navigateur sait recevoir des notifications. */
  | 'possible'
  /** iPhone ou iPad, MemoMe ouvert dans Safari : l'installer d'abord. */
  | 'installer'
  /** Refusées une fois : seuls les réglages du navigateur ou de l'iPhone peuvent les rouvrir. */
  | 'bloquees'
  | 'impossible'

interface Navigateur {
  userAgent: string
  maxTouchPoints: number
  platform?: string
  standalone?: boolean
}

/** Ce que ce navigateur permet, sans rien demander. */
export function possibilite(
  nav: Navigateur = navigator,
  g: typeof globalThis = globalThis,
): Possibilite {
  const ios =
    /iPad|iPhone|iPod/.test(nav.userAgent) ||
    (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1)
  const installee =
    nav.standalone === true || g.matchMedia?.('(display-mode: standalone)').matches === true
  const api = 'serviceWorker' in nav && 'PushManager' in g && 'Notification' in g
  if (!api) return ios && !installee ? 'installer' : 'impossible'
  if (g.Notification.permission === 'denied') return 'bloquees'
  return 'possible'
}

/** La clé publique VAPID (base64url) telle que pushManager.subscribe() l'attend. */
export function cleEnOctets(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4))
    .replaceAll('-', '+')
    .replaceAll('_', '/')
  const brut = atob(base64)
  const octets = new Uint8Array(new ArrayBuffer(brut.length))
  for (let i = 0; i < brut.length; i++) octets[i] = brut.charCodeAt(i)
  return octets
}

/** Le service worker de MemoMe, s'il est actif. Il ne l'est pas en développement (vite). */
async function serviceWorker(): Promise<ServiceWorkerRegistration> {
  const pret = navigator.serviceWorker.ready
  const delai = new Promise<never>((_, refus) =>
    setTimeout(
      () =>
        refus(
          new Error(
            'Le service worker de MemoMe n’est pas actif. Ouvre l’appli compilée, pas le serveur de développement.',
          ),
        ),
      5000,
    ),
  )
  return Promise.race([pret, delai])
}

/**
 * Demande l'accord (la fenêtre du navigateur), puis abonne l'appareil. Renvoie l'abonnement à
 * donner au serveur, ou null si l'accord est refusé.
 */
export async function abonner(cle: string): Promise<PushSubscriptionJSON | null> {
  const accord = await Notification.requestPermission()
  if (accord !== 'granted') return null
  const sw = await serviceWorker()
  const existant = await sw.pushManager.getSubscription()
  const abonnement =
    existant ??
    (await sw.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: cleEnOctets(cle),
    }))
  return abonnement.toJSON()
}

/** Désabonne l'appareil ; renvoie l'adresse de l'abonnement retiré, pour le serveur. */
export async function desabonner(): Promise<string | null> {
  const sw = await serviceWorker()
  const abonnement = await sw.pushManager.getSubscription()
  if (!abonnement) return null
  const { endpoint } = abonnement
  await abonnement.unsubscribe()
  return endpoint
}
