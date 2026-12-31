import { describe, expect, it } from 'vitest'
import type { Element } from '../domaine/types.ts'
import {
  dedoublonner,
  fusionner,
  memeContenu,
  modifiesDepuis,
  purgerCorbeille,
  versionGagnante,
} from './fusion.ts'

interface Truc extends Element {
  titre: string
}

const t = (minute: number) => `2027-01-10T10:${String(minute).padStart(2, '0')}:00.000Z`
const truc = (id: string, minute: number, titre = id, supprimeLe: string | null = null): Truc => ({
  id,
  titre,
  modifieLe: t(minute),
  supprimeLe,
})
const ids = (l: readonly Element[]) => l.map((e) => e.id).sort()

describe('versionGagnante', () => {
  it('garde la plus récente, et le serveur à égalité', () => {
    const vieux = truc('a', 1, 'vieux')
    const recent = truc('a', 2, 'récent')
    expect(versionGagnante(recent, vieux)).toBe(recent)
    expect(versionGagnante(vieux, recent)).toBe(recent)
    const autre = truc('a', 1, 'serveur')
    expect(versionGagnante(vieux, autre)).toBe(autre)
  })

  it('ne fait jamais gagner une date illisible', () => {
    const illisible = { ...truc('a', 5), modifieLe: 'hier' }
    expect(versionGagnante(illisible, truc('a', 1))).not.toBe(illisible)
  })
})

describe('fusionner', () => {
  it('envoie ce que le serveur n’a pas et enregistre ce que l’appareil n’a pas', () => {
    const r = fusionner([truc('a', 1)], [truc('b', 2)])
    expect(ids(r.elements)).toEqual(['a', 'b'])
    expect(ids(r.aEnvoyer)).toEqual(['a'])
    expect(ids(r.aEnregistrer)).toEqual(['b'])
  })

  it('fait gagner la version la plus récente, de chaque côté', () => {
    const r = fusionner(
      [truc('a', 5, 'appareil'), truc('b', 1, 'appareil')],
      [truc('a', 3, 'serveur'), truc('b', 4, 'serveur')],
    )
    expect(r.elements.map((e) => e.titre)).toEqual(['appareil', 'serveur'])
    expect(r.aEnvoyer.map((e) => e.id)).toEqual(['a'])
    expect(r.aEnregistrer.map((e) => e.id)).toEqual(['b'])
  })

  it('ne transmet rien quand les deux côtés ont la même version', () => {
    const r = fusionner(
      [truc('a', 1)],
      [{ titre: 'a', supprimeLe: null, modifieLe: t(1), id: 'a' }],
    )
    expect(r.elements).toHaveLength(1)
    expect(r.aEnvoyer).toEqual([])
    expect(r.aEnregistrer).toEqual([])
  })

  it('à égalité de date mais de contenu différent, prend celle du serveur', () => {
    const r = fusionner([truc('a', 1, 'appareil')], [truc('a', 1, 'serveur')])
    expect(r.elements[0].titre).toBe('serveur')
    expect(r.aEnregistrer).toHaveLength(1)
    expect(r.aEnvoyer).toEqual([])
  })

  it('propage une suppression plus récente qu’une modification', () => {
    const supprime = truc('a', 6, 'a', t(6))
    const r = fusionner([truc('a', 4, 'modifié')], [supprime])
    expect(r.elements[0].supprimeLe).toBe(t(6))
    expect(r.aEnregistrer).toEqual([supprime])
  })

  it('fait revenir un élément modifié après sa suppression', () => {
    const r = fusionner([truc('a', 8, 'modifié après')], [truc('a', 6, 'a', t(6))])
    expect(r.elements[0]).toMatchObject({ titre: 'modifié après', supprimeLe: null })
    expect(r.aEnvoyer).toHaveLength(1)
  })

  it('ne crée jamais de doublon, même avec des identifiants répétés', () => {
    const r = fusionner([truc('a', 1, 'v1'), truc('a', 3, 'v3')], [truc('a', 2), truc('a', 2)])
    expect(r.elements).toHaveLength(1)
    expect(r.elements[0].titre).toBe('v3')
  })

  it('est sans effet quand on la rejoue (import relancé, synchro répétée)', () => {
    const appareil = [truc('a', 5, 'x'), truc('b', 1), truc('c', 2)]
    const serveur = [truc('a', 3), truc('b', 4, 'y'), truc('d', 1)]
    const premiere = fusionner(appareil, serveur)
    // chaque côté applique ce qu'il reçoit
    const serveurApres = fusionner(serveur, premiere.aEnvoyer).elements
    const seconde = fusionner(premiere.elements, serveurApres)
    expect(seconde.aEnvoyer).toEqual([])
    expect(seconde.aEnregistrer).toEqual([])
    expect(seconde.elements).toEqual(premiere.elements)
  })

  it('donne le même état des deux côtés, quel que soit l’ordre (dates toutes différentes)', () => {
    let graine = 7
    const hasard = () => (graine = (graine * 48271) % 2147483647) / 2147483647
    for (let essai = 0; essai < 50; essai++) {
      const minutes = Array.from({ length: 40 }, (_, i) => i).sort(() => hasard() - 0.5)
      const tirer = () =>
        Array.from({ length: 8 }, () => {
          const id = `n${Math.floor(hasard() * 10)}`
          return truc(id, minutes.pop() ?? 0, `${id}-${Math.floor(hasard() * 100)}`)
        })
      const a = tirer()
      const b = tirer()
      const ab = fusionner(a, b).elements
      const ba = fusionner(b, a).elements
      const parId = (l: Truc[]) => [...l].sort((x, y) => x.id.localeCompare(y.id))
      expect(parId(ab)).toEqual(parId(ba))
    }
  })
})

describe('outils de synchro', () => {
  it('dédoublonne en gardant la version la plus récente', () => {
    expect(dedoublonner([truc('a', 2, 'v2'), truc('a', 1, 'v1')]).map((e) => e.titre)).toEqual([
      'v2',
    ])
  })

  it('compare le contenu sans tenir compte de l’ordre des champs', () => {
    expect(memeContenu({ a: 1, b: [{ x: 1, y: 2 }] }, { b: [{ y: 2, x: 1 }], a: 1 })).toBe(true)
    expect(memeContenu({ a: 1, b: undefined }, { a: 1 })).toBe(true)
    expect(memeContenu({ a: [1, 2] }, { a: [2, 1] })).toBe(false)
  })

  it('donne ce qui a changé depuis la dernière synchro', () => {
    const l = [truc('a', 1), truc('b', 5), truc('c', 9)]
    expect(ids(modifiesDepuis(l, t(5)))).toEqual(['c'])
    expect(ids(modifiesDepuis(l, null))).toEqual(['a', 'b', 'c'])
  })

  it('vide la corbeille au-delà de 30 jours', () => {
    const l = [
      truc('garde', 1),
      truc('recent', 1, 'x', '2027-01-05T00:00:00.000Z'),
      truc('vieux', 1, 'x', '2026-11-01T00:00:00.000Z'),
    ]
    expect(ids(purgerCorbeille(l, '2027-01-10T00:00:00.000Z'))).toEqual(['garde', 'recent'])
  })
})
