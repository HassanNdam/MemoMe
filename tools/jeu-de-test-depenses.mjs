#!/usr/bin/env node
// Prépare le jeu de test local du cœur à partir de l'Excel « Analyse dépenses 2022-2026 ».
//
//   pnpm jeu-de-test --excel "<chemin>/Analyse dépenses 2022-2026.xlsx" [--note "<chemin>/Dépenses 2026.txt" --annee 2026]
//
// Il écrit donnees/jeu-de-test/depenses.json, à la racine du dépôt. Le dossier donnees/ est
// ignoré par Git : les vraies données ne quittent jamais la machine (ADR-0004).
// Le test packages/core/src/donnees-reelles.test.ts le lit s'il existe, et se met de côté sinon.
// Aucune dépendance : le .xlsx est un zip, lu avec zlib, et ses feuilles sont du XML simple.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateRawSync } from 'node:zlib'

const GROUPES = [
  'Logement & charges fixes',
  'Vie courante',
  'Sorties, voyages & plaisirs',
  'Famille & entraide',
  'Projets, papiers & imprévus',
]
const TYPES_ENTREES = [
  'Salaire',
  'Freelance',
  'Aides & AVI',
  'Tontines & remboursements',
  'Exceptionnel',
]

function lireArguments(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[i + 1]
  }
  if (!args.excel) {
    console.error(
      'Usage : pnpm jeu-de-test --excel <fichier.xlsx> [--note <fichier.txt> --annee <AAAA>]',
    )
    process.exit(1)
  }
  return args
}

/** Les fichiers d'un zip, décompressés : { "xl/workbook.xml": Buffer, … } */
function dezipper(zip) {
  const fin = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  if (fin < 0) throw new Error("Ce fichier n'est pas un .xlsx (zip illisible)")
  const nombre = zip.readUInt16LE(fin + 10)
  let pos = zip.readUInt32LE(fin + 16)
  const fichiers = {}
  for (let i = 0; i < nombre; i++) {
    const methode = zip.readUInt16LE(pos + 10)
    const taille = zip.readUInt32LE(pos + 20)
    const longNom = zip.readUInt16LE(pos + 28)
    const longExtra = zip.readUInt16LE(pos + 30)
    const longCommentaire = zip.readUInt16LE(pos + 32)
    const local = zip.readUInt32LE(pos + 42)
    const nom = zip.toString('utf8', pos + 46, pos + 46 + longNom)
    const debut = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    const donnees = zip.subarray(debut, debut + taille)
    fichiers[nom] = methode === 8 ? inflateRawSync(donnees) : donnees
    pos += 46 + longNom + longExtra + longCommentaire
  }
  return fichiers
}

const decoder = (s) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')

const attributs = (s) =>
  Object.fromEntries([...s.matchAll(/([\w:]+)="([^"]*)"/g)].map((m) => [m[1], decoder(m[2])]))

const textes = (xml) =>
  [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decoder(m[1])).join('')

const colonne = (ref) =>
  [...ref.replace(/\d+/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1

/** Les lignes d'une feuille, en tableaux de valeurs (texte ou nombre). */
function lireFeuille(fichiers, nomFeuille) {
  const texte = (f) => fichiers[f]?.toString('utf8') ?? ''
  const partages = [...texte('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    textes(m[1]),
  )
  const feuille = [...texte('xl/workbook.xml').matchAll(/<sheet\s([^>]*)\/>/g)]
    .map((m) => attributs(m[1]))
    .find((a) => a.name === nomFeuille)
  if (!feuille) throw new Error(`Pas de feuille « ${nomFeuille} » dans l'Excel`)
  const cible = [...texte('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\s([^>]*)\/>/g)]
    .map((m) => attributs(m[1]))
    .find((a) => a.Id === feuille['r:id']).Target
  const chemin = cible.startsWith('/') ? cible.slice(1) : `xl/${cible}`
  return [...texte(chemin).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((r) => {
    const valeurs = []
    for (const c of r[1].matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = attributs(c[1])
      const v = /<v>([\s\S]*?)<\/v>/.exec(c[2] ?? '')?.[1]
      let valeur = null
      if (a.t === 's') valeur = partages[Number(v)]
      else if (a.t === 'inlineStr') valeur = textes(c[2] ?? '')
      else if (a.t === 'str') valeur = v === undefined ? null : decoder(v)
      else if (v !== undefined) valeur = Number(v)
      valeurs[colonne(a.r)] = valeur
    }
    return valeurs
  })
}

function classement(type, groupe) {
  if (type === 'Revenu') return { genre: 'entree', groupe: TYPES_ENTREES.indexOf(groupe) }
  if (type === 'Dépense') return { genre: 'depense', groupe: GROUPES.indexOf(groupe) }
  if (type === 'Épargne') return { genre: 'epargne', groupe: 0 }
  return { genre: 'mouvement', groupe: 0 }
}

const centimes = (euros) => Math.round(Number(euros) * 100)

const args = lireArguments(process.argv.slice(2))
const fichiers = dezipper(readFileSync(resolve(args.excel)))

// Onglet « Lignes » : Année, Mois n°, Mois, Rubrique, Libellé noté, Valeur notée, Devise,
// Montant (€), Type, Groupe…
const lignes = lireFeuille(fichiers, 'Lignes')
  .slice(1)
  .filter((r) => typeof r[0] === 'number')
  .map((r) => ({
    annee: r[0],
    mois: r[1],
    bloc: r[3],
    libelle: r[4] == null ? '' : String(r[4]),
    valeur: String(r[5]),
    centimes: centimes(r[7]),
    ...classement(r[8], r[9]),
  }))

// Onglet « Par mois » : Année, Mois n°, Mois, Revenus, 5 groupes, Total dépenses, Épargne, Reste
const parMois = lireFeuille(fichiers, 'Par mois')
  .filter((r) => typeof r[0] === 'number' && typeof r[1] === 'number')
  .map((r) => ({
    annee: r[0],
    mois: r[1],
    entrees: centimes(r[3]),
    parGroupe: r.slice(4, 9).map(centimes),
    depenses: centimes(r[9]),
    epargne: centimes(r[10]),
    reste: centimes(r[11]),
  }))

const inconnus = lignes.filter((l) => l.groupe < 0)
if (inconnus.length) throw new Error(`${inconnus.length} lignes ont un groupe inconnu`)

const jeu = {
  source: 'Analyse dépenses 2022-2026.xlsx',
  genereLe: new Date().toISOString(),
  lignes,
  parMois,
}
if (args.note) {
  jeu.note = { annee: Number(args.annee), texte: readFileSync(resolve(args.note), 'utf8') }
}

const racine = join(dirname(fileURLToPath(import.meta.url)), '..')
const sortie = join(racine, 'donnees', 'jeu-de-test', 'depenses.json')
mkdirSync(dirname(sortie), { recursive: true })
writeFileSync(sortie, JSON.stringify(jeu))
console.log(
  `${lignes.length} lignes, ${parMois.length} mois${jeu.note ? `, note ${jeu.note.annee}` : ''} → ${sortie}`,
)
