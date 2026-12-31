/** Sans accents et en minuscules : « Épargne » et « epargne » se valent. Sert aussi à la recherche. */
export function normaliser(texte: string): string {
  return texte
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/**
 * La clé d'un libellé pour le dictionnaire : sans accents, sans parenthèses, lettres et chiffres
 * seulement. « Resto & Pause (midi) » et « resto&pause » ont la même clé : « restopause ».
 */
export function cleDeLibelle(libelle: string): string {
  return normaliser(libelle)
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]/g, '')
}
