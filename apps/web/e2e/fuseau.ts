/**
 * Le fuseau du navigateur des tests. Les dates que les tests calculent eux-mêmes doivent le
 * suivre : sur GitHub, Node est en UTC, et la nuit du Nouvel An il y était encore 2026 quand le
 * navigateur était déjà en 2027.
 */
export const FUSEAU = 'Europe/Paris'

/** L'année et le mois en cours tels que les voit le navigateur des tests : { annee: '2027', mois: '01' }. */
export function moisDuNavigateur(maintenant = new Date()): { annee: string; mois: string } {
  const parts = new Intl.DateTimeFormat('fr-FR', {
    timeZone: FUSEAU,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(maintenant)
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return { annee: part('year'), mois: part('month') }
}
