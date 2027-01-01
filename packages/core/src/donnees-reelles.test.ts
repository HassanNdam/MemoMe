// Les règles du cœur face aux vraies dépenses 2022-2026 (tâche s1-7).
// Le jeu vient de l'Excel validé, préparé en local par « pnpm jeu-de-test » dans donnees/, que Git
// ignore : aucun montant ni libellé réel n'est écrit ici. Sans ce fichier (en CI, par exemple),
// ces tests sont mis de côté.
import { describe, expect, it } from 'vitest'
import { totauxDeLAnnee } from './budget/totaux.ts'
import {
  apprendre,
  classer,
  construireDictionnaire,
  type Dictionnaire,
} from './classement/classer.ts'
import { categoriesFixes } from './domaine/categories.ts'
import { cleMois } from './domaine/dates.ts'
import { lireExportPrototype } from './echange/prototype.ts'
import type { Classement, Genre } from './domaine/types.ts'
import { lireLigne, lireMontant } from './montants/lecture.ts'
import { lireNoteDeDepenses, type Rubrique } from './montants/note-de-depenses.ts'
import { dictionnaireDe } from './classement/dictionnaire.ts'
import { lireSaisieDuMois } from './saisie/saisie-du-mois.ts'

interface LigneDuJeu {
  annee: number
  mois: number
  /** Le bloc de la note : « Entrées », « Factures », « Help (aides) »… */
  bloc: string
  libelle: string
  valeur: string
  centimes: number
  genre: Genre
  groupe: number
}

interface MoisDuJeu {
  annee: number
  mois: number
  entrees: number
  parGroupe: number[]
  depenses: number
  epargne: number
  reste: number
}

interface Jeu {
  lignes: LigneDuJeu[]
  parMois: MoisDuJeu[]
  note?: { annee: number; texte: string }
}

/** Chemin absolu de donnees/jeu-de-test/depenses.json, fourni par vitest.config.ts. */
declare const __JEU_DE_TEST__: string

async function chargerJeu(): Promise<Jeu | null> {
  try {
    const module = await import(/* @vite-ignore */ __JEU_DE_TEST__)
    return module.default as Jeu
  } catch {
    return null
  }
}

const jeu = await chargerJeu()

/** La rubrique et le groupe suggéré que donne le bloc de la note, comme lireNoteDeDepenses. */
function lireBloc(bloc: string): { rubrique: Rubrique; groupeDuBloc: number | null } {
  const b = bloc.toLowerCase()
  if (b.startsWith('entr')) return { rubrique: 'entree', groupeDuBloc: null }
  if (b.startsWith('saving')) return { rubrique: 'epargne', groupeDuBloc: null }
  if (b.startsWith('facture')) return { rubrique: 'depense', groupeDuBloc: 0 }
  if (b.startsWith('help')) return { rubrique: 'depense', groupeDuBloc: 3 }
  if (b.startsWith('invest')) return { rubrique: 'depense', groupeDuBloc: 4 }
  return { rubrique: 'depense', groupeDuBloc: null }
}

const meme = (a: Classement, b: Classement) => a.genre === b.genre && a.groupe === b.groupe

describe.skipIf(!jeu)('tes vraies données (jeu local, hors Git)', () => {
  const { lignes, parMois, note } = jeu ?? { lignes: [], parMois: [] }

  it(`lit les ${lignes.length} montants au centime`, () => {
    const fausses = lignes.filter((l) => lireMontant(l.valeur)?.centimes !== l.centimes)
    expect(fausses).toEqual([])
    const avecLibelle = lignes.filter((l) => l.libelle.trim())
    const malLues = avecLibelle.filter((l) => {
      const lue = lireLigne(`${l.libelle}:${l.valeur}`)
      return lue?.libelle !== l.libelle.trim() || lue.centimes !== l.centimes
    })
    expect(malLues).toEqual([])
  })

  it(`retrouve les totaux des ${parMois.length} mois de l’Excel au centime`, () => {
    const comptables = lignes.map((l) => ({ ...l, mois: cleMois(l.annee, l.mois) }))
    const ecarts: string[] = []
    for (const attendu of parMois) {
      const t = totauxDeLAnnee(attendu.annee, comptables).mois[attendu.mois - 1]
      const calcule = {
        entrees: t.entrees,
        parGroupe: t.parGroupe,
        depenses: t.depenses,
        epargne: t.epargne,
        reste: t.reste,
      }
      const { annee, mois, ...reste } = attendu
      if (JSON.stringify(calcule) !== JSON.stringify(reste)) ecarts.push(cleMois(annee, mois))
    }
    expect(ecarts).toEqual([])
  })

  it('range les lignes comme l’Excel', () => {
    const exemples = lignes.map((l) => ({
      libelle: l.libelle,
      ...lireBloc(l.bloc),
      classement: { genre: l.genre, groupe: l.groupe },
    }))
    const complet = construireDictionnaire(exemples)
    let avecDictionnaire = 0
    let auFilDeLEau = 0
    let motsCles = 0
    let appris: Dictionnaire = {}
    for (const e of exemples) {
      const options = { rubrique: e.rubrique, groupeDuBloc: e.groupeDuBloc }
      if (meme(classer(e.libelle, { ...options, dictionnaire: complet }), e.classement))
        avecDictionnaire++
      // comme en vrai : chaque ligne est rangée avant que le dictionnaire ne l'apprenne
      if (meme(classer(e.libelle, { ...options, dictionnaire: appris }), e.classement))
        auFilDeLEau++
      if (meme(classer(e.libelle, options), e.classement)) motsCles++
      appris = apprendre(appris, e.libelle, e.classement, e.rubrique)
    }
    const part = (n: number) => n / exemples.length
    // Mesuré le 31/12/2026 : 97,5 %, 86,9 % et 83,4 %. L'Excel range parfois un même libellé
    // dans deux groupes selon le mois : le dictionnaire ne peut pas atteindre 100 %.
    expect(part(avecDictionnaire)).toBeGreaterThanOrEqual(0.97)
    expect(part(auFilDeLEau)).toBeGreaterThanOrEqual(0.85)
    expect(part(motsCles)).toBeGreaterThanOrEqual(0.8)
  })

  it.skipIf(!note)('lit la note de dépenses brute de l’année comme l’Excel, mois par mois', () => {
    if (!note) return
    const lecture = lireNoteDeDepenses(note.texte)
    const attendues = lignes.filter((l) => l.annee === note.annee)
    expect(lecture.nonComprises).toEqual([])
    expect(lecture.lignes).toHaveLength(attendues.length)
    lecture.lignes.forEach((lue, i) => {
      const attendue = attendues[i]
      expect(lue.mois).toBe(attendue.mois)
      expect(lue.centimes).toBe(attendue.centimes)
      expect(lue.rubrique).toBe(lireBloc(attendue.bloc).rubrique)
    })
  })

  it.skipIf(!note)('range la note de l’année collée dans l’écran du mois (s4-5)', () => {
    if (!note) return
    // Comme sur l'appareil : le dictionnaire vient des années d'avant, déjà notées.
    const avant = lignes
      .filter((l) => l.annee < note.annee)
      .map((l) => ({
        ...l,
        mois: cleMois(l.annee, l.mois),
        modifieLe: '2026-01-01T00:00:00.000Z',
        supprimeLe: null,
      }))
    const saisie = lireSaisieDuMois(note.texte, {
      mois: cleMois(note.annee, 1),
      dictionnaire: dictionnaireDe(avant, []),
    })
    const attendues = lignes.filter((l) => l.annee === note.annee)
    expect(saisie.nonComprises).toEqual([])
    expect(saisie.lignes).toHaveLength(attendues.length)
    // Chaque ligne tombe dans son mois, avec son montant
    for (let m = 1; m <= 12; m++) {
      const cle = cleMois(note.annee, m)
      const lues = saisie.lignes.filter((l) => l.mois === cle).length
      expect(lues, cle).toBe(attendues.filter((l) => l.mois === m).length)
    }
    const bien = saisie.lignes.filter((l, i) => meme(l.classement, attendues[i])).length
    // Mesuré le 31/12/2026 : 86,0 % (83,3 % avec les mots clés seuls). Le reste se corrige à la
    // main, et chaque correction est apprise.
    expect(bien / attendues.length).toBeGreaterThanOrEqual(0.85)
  })
})

/** Début du chemin des sauvegardes du prototype (…/prototype-), fourni par vitest.config.ts. */
declare const __EXPORTS_PROTOTYPE__: string

async function chargerExport(nom: 'notes' | 'archives'): Promise<unknown> {
  try {
    const module = await import(/* @vite-ignore */ `${__EXPORTS_PROTOTYPE__}${nom}.json`)
    return module.default as unknown
  } catch {
    return null
  }
}

const exportNotes = await chargerExport('notes')
const exportArchives = await chargerExport('archives')

// L'import du sprint 5 (s5-5, s5-9) sur tes deux sauvegardes du prototype : notes et archives.
describe.skipIf(!jeu || !exportNotes || !exportArchives)('l’import de tes sauvegardes', () => {
  const quand = { instant: '2027-01-01T12:00:00.000Z', jour: '2027-01-01' }
  const rien = { categories: categoriesFixes(), budgets: [], lignes: [] }
  const notes = exportNotes ? lireExportPrototype(exportNotes, rien, quand) : null
  const archives = exportArchives ? lireExportPrototype(exportArchives, rien, quand) : null

  it('reprend tes 59 notes, tes budgets et tes archives, sans rien laisser de côté', () => {
    expect(notes?.resume).toMatchObject({ notes: 59, archives: 0, budgets: 2, ignores: 0 })
    expect(archives?.resume).toMatchObject({ notes: 0, archives: 7, budgets: 4, ignores: 0 })
    expect(archives?.listes.budgets.every((b) => b.archive)).toBe(true)
  })

  it('redonne les totaux de l’Excel au centime, mois par mois, de 2022 à 2026', () => {
    const lignes = [...(notes?.listes.lignes ?? []), ...(archives?.listes.lignes ?? [])]
    expect(lignes).toHaveLength(jeu?.lignes.length ?? 0)
    expect(new Set(lignes.map((l) => l.id)).size).toBe(lignes.length)
    const ecarts: string[] = []
    for (const attendu of jeu?.parMois ?? []) {
      const t = totauxDeLAnnee(attendu.annee, lignes).mois[attendu.mois - 1]
      const { annee, mois, ...reste } = attendu
      const calcule = {
        entrees: t.entrees,
        parGroupe: t.parGroupe,
        depenses: t.depenses,
        epargne: t.epargne,
        reste: t.reste,
      }
      if (JSON.stringify(calcule) !== JSON.stringify(reste)) ecarts.push(cleMois(annee, mois))
    }
    expect(ecarts).toEqual([])
  })
})
