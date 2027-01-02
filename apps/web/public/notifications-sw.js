// Les notifications de MemoMe (ADR-09, sprint 6), ajoutées au service worker de Workbox par
// importScripts (vite.config.ts). Le serveur envoie { titre, corps, adresse } ; toucher la
// notification ouvre l'adresse dans MemoMe.

self.addEventListener('push', (event) => {
  let message = {}
  try {
    message = event.data ? event.data.json() : {}
  } catch {
    message = { corps: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(message.titre || 'MemoMe', {
      body: message.corps || '',
      icon: '/pwa-192x192.png',
      badge: '/pwa-64x64.png',
      lang: 'fr',
      // Un nouveau rappel remplace celui de la veille, au lieu de s'empiler.
      tag: 'memome-rappel',
      data: { adresse: message.adresse || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const adresse = new URL(event.notification.data?.adresse || '/', self.location.origin).href
  event.waitUntil(
    (async () => {
      const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const ouverte = fenetres.find((f) => 'focus' in f)
      if (ouverte) {
        await ouverte.focus()
        if ('navigate' in ouverte) await ouverte.navigate(adresse)
        return
      }
      await self.clients.openWindow(adresse)
    })(),
  )
})
