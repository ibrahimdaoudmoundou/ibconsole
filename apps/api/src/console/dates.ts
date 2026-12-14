/** Dates calendaires (AAAA-MM-JJ) à l'heure de Douala. */
export const jourDouala = (d: Date = new Date()) => new Date(d.getTime() + 3600_000).toISOString().slice(0, 10);
export const ajouterJours = (j: string, n: number) => { const d = new Date(`${j}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** Ajoute des mois en restant sur le dernier jour si le mois cible est plus court (31/01 + 1 mois = 28/02). */
export function ajouterMois(j: string, n: number) {
  const [a, m, jj] = j.split('-').map(Number) as [number, number, number];
  const cible = new Date(Date.UTC(a, m - 1 + n, 1));
  const dernier = new Date(Date.UTC(cible.getUTCFullYear(), cible.getUTCMonth() + 1, 0)).getUTCDate();
  cible.setUTCDate(Math.min(jj, dernier));
  return cible.toISOString().slice(0, 10);
}
export const ecartJours = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
export const dateFr = (j: string | null | undefined) => (j ? j.split('-').reverse().join('/') : '—');
export const fcfa = (n: number) => `${new Intl.NumberFormat('fr-FR').format(n).replace(/[  ]/g, ' ')} FCFA`;
