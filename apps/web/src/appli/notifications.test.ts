import { describe, expect, it } from 'vitest'
import { cleEnOctets, possibilite } from './notifications.ts'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1'
const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'

/** Un navigateur inventé : avec ou sans Push API, installé ou non, accord donné ou refusé. */
function navigateur({
  agent,
  push = true,
  installee = false,
  accord = 'default',
}: {
  agent: string
  push?: boolean
  installee?: boolean
  accord?: NotificationPermission
}) {
  const nav = { userAgent: agent, maxTouchPoints: 5, ...(push ? { serviceWorker: {} } : {}) }
  const g = {
    matchMedia: (q: string) => ({ matches: installee && q.includes('standalone') }),
    ...(push ? { PushManager: class {}, Notification: { permission: accord } } : {}),
  } as unknown as typeof globalThis
  return [nav, g] as const
}

describe('ce que le navigateur permet', () => {
  it('sur l’iPhone, dans Safari : installer MemoMe d’abord', () => {
    expect(possibilite(...navigateur({ agent: IPHONE, push: false }))).toBe('installer')
  })

  it('sur l’iPhone, appli installée (iOS 16.4 et plus) : possible', () => {
    expect(possibilite(...navigateur({ agent: IPHONE, installee: true }))).toBe('possible')
  })

  it('refusées une fois : bloquées', () => {
    expect(possibilite(...navigateur({ agent: CHROME, accord: 'denied' }))).toBe('bloquees')
  })

  it('un navigateur sans Push API : impossible', () => {
    expect(possibilite(...navigateur({ agent: CHROME, push: false }))).toBe('impossible')
  })
})

it('change la clé publique VAPID en octets pour le navigateur', () => {
  // 65 octets : 0x04 puis les deux coordonnées du point.
  const cle = `BA${'A'.repeat(85)}`
  const octets = cleEnOctets(cle)
  expect(octets).toHaveLength(65)
  expect(octets[0]).toBe(4)
  expect(cleEnOctets('-_8')).toEqual(new Uint8Array([0xfb, 0xff]))
})
