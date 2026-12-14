/**
 * État d'abonnement d'une structure (tenu par IBTech Console, recopié dans `organisations`).
 * Pas d'abonnement (null) : structure hors abonnement (licence installée, structure IBTech) → jamais bloquée.
 */
export const STATUTS_ABONNEMENT = ['ESSAI', 'ACTIF', 'EN_RETARD', 'SUSPENDU', 'RESILIE'] as const;
export type StatutAbonnement = (typeof STATUTS_ABONNEMENT)[number];
/** Jours de grâce après la fin de période avant le passage en lecture seule. */
export const GRACE_JOURS = 7;

export interface Abonnement { statut: string | null; fin: string | null; formule?: string | null; utilisateursMax?: number | null }

/** Jour courant à Douala (UTC+1), au format AAAA-MM-JJ. */
export const aujourdhui = (d: Date = new Date()) => new Date(d.getTime() + 3600_000).toISOString().slice(0, 10);
const jours = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

export function etatAbonnement(a: Abonnement | null | undefined, jour = aujourdhui()) {
  if (!a?.statut) return { gere: false as const, bloque: false, joursRestants: null as number | null, alerte: null as null | 'ESSAI' | 'FIN_PROCHE' | 'GRACE' | 'BLOQUE' };
  const restants = a.fin ? jours(jour, a.fin) : null;
  const bloque = a.statut === 'SUSPENDU' || a.statut === 'RESILIE' || (restants !== null && restants < -GRACE_JOURS);
  const alerte = bloque ? 'BLOQUE' : restants !== null && restants < 0 ? 'GRACE' : a.statut === 'ESSAI' ? 'ESSAI' : restants !== null && restants <= 7 ? 'FIN_PROCHE' : null;
  return { gere: true as const, bloque, joursRestants: restants, alerte };
}
