import { describe, expect, it } from 'vitest'
import {
  heureEnClair,
  instantCourt,
  instantEnClair,
  sauvegardesDemo,
  tailleEnClair,
} from './sauvegardes.ts'

/** Les heures s'écrivent avec des espaces insécables : « 21 h 02 » ne se coupe pas. */
const nb = (texte: string) => texte.replace(/(\d) h (\d)/g, '$1\u00a0h\u00a0$2')

/** Un instant à l'heure de l'appareil, quel que soit son fuseau (CI en UTC, PC à Paris). */
const local = (jour: number, heure: number, minute = 0) =>
  new Date(2027, 0, jour, heure, minute).toISOString()

describe('les dates des sauvegardes, en clair', () => {
  const aujourdhui = '2027-01-15'

  it('dit cette nuit, aujourd’hui, hier', () => {
    expect(instantEnClair(local(15, 3), aujourdhui)).toBe(nb('cette nuit à 3 h 00'))
    expect(instantEnClair(local(15, 14, 7), aujourdhui)).toBe(nb('aujourd’hui à 14 h 07'))
    expect(instantEnClair(local(14, 21, 2), aujourdhui)).toBe(nb('hier à 21 h 02'))
  })

  it('donne le jour, et l’année seulement si ce n’est pas celle-ci', () => {
    expect(instantEnClair(local(1, 3), aujourdhui)).toBe(nb('vendredi 1 janvier à 3 h 00'))
    expect(instantEnClair(new Date(2026, 11, 31, 3).toISOString(), aujourdhui)).toBe(
      nb('jeudi 31 décembre 2026 à 3 h 00'),
    )
  })

  it('raccourcit pour la liste, sans l’année', () => {
    expect(instantCourt(local(15, 3), aujourdhui)).toBe(nb('Cette nuit, 3 h 00'))
    expect(instantCourt(local(15, 9, 41), aujourdhui)).toBe(nb('Aujourd’hui, 9 h 41'))
    expect(instantCourt(local(14, 3), aujourdhui)).toBe(nb('Hier, 3 h 00'))
    expect(instantCourt(new Date(2026, 11, 31, 3).toISOString(), aujourdhui)).toBe(
      nb('Jeu. 31 déc., 3 h 00'),
    )
  })

  it('dit les tailles et les heures comme on les lit', () => {
    expect(tailleEnClair(512)).toBe('512 octets')
    expect(tailleEnClair(80_870)).toBe('79 Ko')
    expect(tailleEnClair(1_300_000)).toBe('1,2 Mo')
    expect(heureEnClair('07:30')).toBe(nb('7 h 30'))
    expect(heureEnClair('21:05')).toBe(nb('21 h 05'))
  })
})

describe('les exemples de ?demo', () => {
  it('une semaine de nuits, la plus récente d’abord, avec une nuit sans Google Drive', () => {
    const etat = sauvegardesDemo(new Date(2027, 0, 15, 10))
    expect(etat.sauvegardes).toHaveLength(7)
    expect(instantEnClair(etat.sauvegardes[0].le, '2027-01-15')).toBe(nb('cette nuit à 3 h 00'))
    expect(etat.sauvegardes.filter((s) => s.google === 'echec')).toHaveLength(1)
  })

  it('avant 3 h, la dernière nuit est celle d’hier', () => {
    const etat = sauvegardesDemo(new Date(2027, 0, 15, 1))
    expect(instantEnClair(etat.sauvegardes[0].le, '2027-01-15')).toBe(nb('hier à 3 h 00'))
  })
})
