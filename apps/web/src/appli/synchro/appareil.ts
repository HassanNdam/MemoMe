/**
 * Le nom de l'appareil tel qu'il apparaît dans « Appareils connectés » : « iPhone · Safari »,
 * « PC · Edge »… Assez pour reconnaître un téléphone perdu, sans rien de plus précis.
 */
export function nomAppareil(ua: string, installee = false): string {
  const appareil = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua) || (/Macintosh/.test(ua) && /Mobile\//.test(ua))
      ? 'iPad'
      : /Android/.test(ua)
        ? /Mobile/.test(ua)
          ? 'Téléphone Android'
          : 'Tablette Android'
        : /Windows/.test(ua)
          ? 'PC'
          : /Macintosh|Mac OS X/.test(ua)
            ? 'Mac'
            : /Linux|CrOS/.test(ua)
              ? 'Ordinateur'
              : 'Appareil'
  if (installee) return `${appareil} · appli`
  const navigateur = /Edg(e|A|iOS)?\//.test(ua)
    ? 'Edge'
    : /Firefox|FxiOS/.test(ua)
      ? 'Firefox'
      : /OPR\//.test(ua)
        ? 'Opera'
        : /Chrome|CriOS/.test(ua)
          ? 'Chrome'
          : /Safari/.test(ua)
            ? 'Safari'
            : null
  return navigateur ? `${appareil} · ${navigateur}` : appareil
}

/** Le nom de cet appareil, d'après le navigateur. */
export function nomDeCetAppareil(): string {
  const installee =
    globalThis.matchMedia?.('(display-mode: standalone)').matches === true ||
    (globalThis.navigator as { standalone?: boolean } | undefined)?.standalone === true
  return nomAppareil(globalThis.navigator?.userAgent ?? '', installee)
}
