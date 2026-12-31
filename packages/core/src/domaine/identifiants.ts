interface CryptoMinimal {
  randomUUID?: () => string
  getRandomValues?: <T extends Uint8Array>(tableau: T) => T
}

/**
 * Un identifiant UUID v4, créé sur l'appareil : une note créée hors connexion garde le même
 * identifiant une fois arrivée sur le serveur, ce qui évite les doublons (ADR-0005).
 */
export function nouvelIdentifiant(crypto: CryptoMinimal | undefined = lireCrypto()): string {
  if (crypto?.randomUUID) return crypto.randomUUID()
  const octets = new Uint8Array(16)
  if (crypto?.getRandomValues) crypto.getRandomValues(octets)
  else for (let i = 0; i < 16; i++) octets[i] = Math.floor(Math.random() * 256)
  octets[6] = (octets[6] & 0x0f) | 0x40 // version 4
  octets[8] = (octets[8] & 0x3f) | 0x80 // variante RFC 4122
  const h = Array.from(octets, (o) => o.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

function lireCrypto(): CryptoMinimal | undefined {
  return (globalThis as { crypto?: CryptoMinimal }).crypto
}
