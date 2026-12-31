import { describe, expect, it } from 'vitest'
import { estALaCorbeille, estAPurger, mettreALaCorbeille, restaurer } from './corbeille.ts'
import { nouvelIdentifiant } from './identifiants.ts'
import { creerNote } from './notes.ts'
import type { Moment } from './dates.ts'

const t0: Moment = { instant: '2027-01-01T10:00:00.000Z', jour: '2027-01-01' }
const t1: Moment = { instant: '2027-01-02T10:00:00.000Z', jour: '2027-01-02' }

describe('corbeille', () => {
  const note = creerNote({ id: 'n', titre: 'x' }, t0)

  it('met à la corbeille et restaure en datant le changement', () => {
    const jetee = mettreALaCorbeille(note, t1)
    expect(estALaCorbeille(jetee)).toBe(true)
    expect(jetee).toMatchObject({ supprimeLe: t1.instant, modifieLe: t1.instant })
    expect(mettreALaCorbeille(jetee, t0)).toBe(jetee)
    const revenue = restaurer(jetee, t1)
    expect(estALaCorbeille(revenue)).toBe(false)
    expect(restaurer(revenue, t1)).toBe(revenue)
  })

  it('efface pour de bon au-delà de 30 jours', () => {
    const jetee = mettreALaCorbeille(note, t0)
    expect(estAPurger(jetee, '2027-01-31T09:00:00.000Z')).toBe(false)
    expect(estAPurger(jetee, '2027-01-31T10:00:01.000Z')).toBe(true)
    expect(estAPurger(note, '2030-01-01T00:00:00.000Z')).toBe(false)
  })
})

describe('nouvelIdentifiant', () => {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

  it('crée des UUID v4 différents', () => {
    const a = nouvelIdentifiant()
    expect(a).toMatch(uuid)
    expect(nouvelIdentifiant()).not.toBe(a)
  })

  it('se passe de randomUUID sur un appareil ancien', () => {
    const avecAleatoire = nouvelIdentifiant({
      getRandomValues: <T extends Uint8Array>(t: T) => t.fill(0xab),
    })
    expect(avecAleatoire).toBe('abababab-abab-4bab-abab-abababababab')
    expect(nouvelIdentifiant({})).toMatch(uuid)
    expect(nouvelIdentifiant(undefined)).toMatch(uuid)
  })
})
