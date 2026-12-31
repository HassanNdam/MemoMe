import { describe, expect, it } from 'vitest'
import { lireNoteDeDepenses } from './note-de-depenses.ts'

const NOTE = `Dépenses 2027 :
_______________

Janvier :

Entrée :
‎————
‎Salaire:1800€
Freelance:300€

‎T:2100€

‎Dépenses :
‎---------------
Courses:120€
Taxi:10k
Cursor:

Factures:
Loyer:550€

Savings:
Livret:200€

Help (aides) :
Famille:50k

sT:1800€

February:
Dépenses Cameroun :
Marché:5k
Total : 7,62€
Carburant:€ (à remplir)
..etc`

describe('lireNoteDeDepenses', () => {
  const lecture = lireNoteDeDepenses(NOTE)

  it('lit les lignes avec leur rubrique et leur mois', () => {
    expect(lecture.lignes.map((l) => [l.libelle, l.centimes, l.rubrique, l.mois] as const)).toEqual(
      [
        ['Salaire', 180000, 'entree', 1],
        ['Freelance', 30000, 'entree', 1],
        ['Courses', 12000, 'depense', 1],
        ['Taxi', 1524, 'depense', 1],
        ['Loyer', 55000, 'depense', 1],
        ['Livret', 20000, 'epargne', 1],
        ['Famille', 7622, 'depense', 1],
        ['Marché', 762, 'depense', 2],
      ],
    )
  })

  it('donne le groupe que suggère le bloc', () => {
    expect(lecture.lignes.map((l) => [l.libelle, l.groupeDuBloc])).toEqual([
      ['Salaire', null],
      ['Freelance', null],
      ['Courses', null],
      ['Taxi', null],
      ['Loyer', 0],
      ['Livret', null],
      ['Famille', 3],
      ['Marché', null],
    ])
    const invest = lireNoteDeDepenses('Investments :\nOrdinateur:800€')
    expect(invest.lignes[0]).toMatchObject({ rubrique: 'depense', groupeDuBloc: 4 })
  })

  it('ignore les totaux déjà calculés', () => {
    expect(lecture.totauxIgnores.map((t) => t.texte)).toEqual([
      'T:2100€',
      'sT:1800€',
      'Total : 7,62€',
    ])
  })

  it('garde les lignes non comprises avec leur numéro', () => {
    expect(lecture.nonComprises).toEqual([{ numero: 35, texte: '..etc' }])
  })

  it('met à part les libellés laissés sans montant', () => {
    expect(lecture.sansMontant).toEqual([
      { numero: 17, texte: 'Cursor:' },
      { numero: 34, texte: 'Carburant:€ (à remplir)' },
    ])
  })

  it('reconnaît les titres soulignés, précisés ou entre parenthèses', () => {
    const l = lireNoteDeDepenses(
      [
        'Juin () :',
        'Entrée : ------------',
        'Prime:100€',
        'Dépenses/IDF :',
        'Pain:2€',
        'Savings(-):',
        'PEL:50€',
        '(AVRIL) (partie perdue):',
        'Factures: ----------',
        'Box:30€',
      ].join('\n'),
    )
    expect(l.lignes.map((x) => [x.libelle, x.mois, x.rubrique, x.groupeDuBloc])).toEqual([
      ['Prime', 6, 'entree', null],
      ['Pain', 6, 'depense', null],
      ['PEL', 6, 'epargne', null],
      ['Box', 4, 'depense', 0],
    ])
    expect(l.nonComprises).toEqual([])
  })

  it('remet la rubrique à zéro à chaque nouveau mois', () => {
    const l = lireNoteDeDepenses('Mars 2027\nPain:2€\n(APRIL)\nSavings :\nPEL:10€\nMai\nLait:1€')
    expect(l.lignes.map((x) => [x.libelle, x.rubrique, x.mois])).toEqual([
      ['Pain', null, 3],
      ['PEL', 'epargne', 4],
      ['Lait', null, 5],
    ])
  })

  it('lit un mois collé sans titre ni rubrique', () => {
    const l = lireNoteDeDepenses('Courses:45\r\nTaxi:25k\r\n')
    expect(l.lignes).toHaveLength(2)
    expect(l.lignes[1]).toMatchObject({ numero: 2, fcfa: 25_000, rubrique: null, mois: null })
  })
})
