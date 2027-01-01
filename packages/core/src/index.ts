// Point d'entrée du cœur de MemoMe : les règles, écrites une fois en TypeScript pur (ADR-0004).

// Modèle du domaine
export type * from './domaine/types.ts'
export * from './domaine/constantes.ts'
export * from './domaine/dates.ts'
export { nouvelIdentifiant } from './domaine/identifiants.ts'
export * from './domaine/corbeille.ts'
export * from './domaine/notes.ts'
export * from './domaine/categories.ts'
export * from './domaine/budget.ts'
export * from './domaine/lignes.ts'

// Montants
export * from './montants/devise.ts'
export * from './montants/lecture.ts'
export * from './montants/note-de-depenses.ts'
export * from './montants/format.ts'

// Classement
export * from './classement/cle.ts'
export { MOTS_CLES, type RegleMotsCles } from './classement/mots-cles.ts'
export * from './classement/classer.ts'
export * from './classement/dictionnaire.ts'

// Totaux et budget
export * from './budget/totaux.ts'

// Saisie rapide et échéances
export * from './saisie/saisie-rapide.ts'
export * from './saisie/saisie-du-mois.ts'
export * from './echeances/echeances.ts'

// Synchronisation
export * from './synchro/fusion.ts'

// Échange : sauvegardes et import depuis le prototype
export * from './echange/sauvegarde.ts'
export * from './echange/prototype.ts'
