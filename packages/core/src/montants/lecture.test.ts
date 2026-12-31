import { describe, expect, it } from 'vitest'
import { lireLigne, lireMontant } from './lecture.ts'

describe('lireMontant', () => {
  it.each([
    // valeur tapée, centimes, part en FCFA
    ['45', 4500, 0],
    ['45€', 4500, 0],
    ['€50', 5000, 0],
    ['20.4€', 2040, 0],
    ['20,40 €', 2040, 0],
    ['1.234,56€', 123456, 0],
    ['1,234.56', 123456, 0],
  ])('lit les euros : « %s »', (valeur, centimes, fcfa) => {
    expect(lireMontant(valeur)).toEqual({ centimes, fcfa })
  })

  it.each([
    ['25k', 3811, 25_000],
    ['3.2k', 488, 3_200],
    ['2,5K', 381, 2_500],
    ['1M100', 167694, 1_100_000],
    ['2M500', 381123, 2_500_000],
    ['1M5', 228674, 1_500_000],
    ['2M', 304898, 2_000_000],
    ['90.000f', 13720, 90_000],
    ['655957f', 100000, 655_957],
  ])('convertit le FCFA au taux fixe : « %s »', (valeur, centimes, fcfa) => {
    expect(lireMontant(valeur)).toEqual({ centimes, fcfa })
  })

  it('additionne les « + »', () => {
    expect(lireMontant('59€+50€+85€')).toEqual({ centimes: 19400, fcfa: 0 })
    expect(lireMontant('70.5€ + 9.5€(carte bleue)')).toEqual({ centimes: 8000, fcfa: 0 })
    // euros et FCFA dans la même ligne : un seul arrondi, sur le total
    expect(lireMontant('150€ + 50.000f')).toEqual({ centimes: 22622, fcfa: 50_000 })
  })

  it('ignore les précisions entre parenthèses', () => {
    expect(lireMontant('120€ (max110€)')?.centimes).toBe(12000)
    expect(lireMontant('75(max:90€)')?.centimes).toBe(7500)
    expect(lireMontant('30€ (taxi 5.2k, box 5.2k)')).toEqual({ centimes: 3000, fcfa: 0 })
    expect(lireMontant('900€ (200€ vers décembre)')?.centimes).toBe(90000)
    // un « + » entre parenthèses ne découpe pas
    expect(lireMontant('20€ (10€+10€)')?.centimes).toBe(2000)
  })

  it('prend le montant dans la parenthèse quand il n’est que là', () => {
    expect(lireMontant('12.5€ (covoiturage)+40€(taxi)+Achat(30€) + Resto(25€)')?.centimes).toBe(
      10750,
    )
    expect(lireMontant('Sortie (120€)')?.centimes).toBe(12000)
  })

  it('ne prend jamais un « max » pour un montant', () => {
    expect(lireMontant('(max 100€)')).toBeNull()
  })

  it('renvoie null sans montant', () => {
    expect(lireMontant('')).toBeNull()
    expect(lireMontant('à voir')).toBeNull()
  })
})

describe('lireLigne', () => {
  it('sépare le libellé du montant aux deux-points', () => {
    expect(lireLigne('Courses:170€')).toEqual({
      libelle: 'Courses',
      valeur: '170€',
      centimes: 17000,
      fcfa: 0,
    })
    expect(lireLigne('Resto&Pause: 9€')).toMatchObject({ libelle: 'Resto&Pause', centimes: 900 })
  })

  it('accepte « Libellé montant » sans deux-points', () => {
    expect(lireLigne('Taxi 25k')).toMatchObject({ libelle: 'Taxi', valeur: '25k', fcfa: 25_000 })
  })

  it('nettoie les marques invisibles et les puces', () => {
    expect(lireLigne('\u200eFiverr:302€ ')).toMatchObject({ libelle: 'Fiverr', centimes: 30200 })
    expect(lireLigne('- Pain: 2€')).toMatchObject({ libelle: 'Pain', centimes: 200 })
  })

  it('garde les deux-points de la valeur', () => {
    expect(lireLigne('Courses:75(max:90€)')).toMatchObject({
      valeur: '75(max:90€)',
      centimes: 7500,
    })
  })

  it('renvoie null sans libellé ou sans montant', () => {
    expect(lireLigne('Cursor:')).toBeNull()
    expect(lireLigne(':45€')).toBeNull()
    expect(lireLigne('Penser au garage')).toBeNull()
    expect(lireLigne('   ')).toBeNull()
  })
})
