/**
 * Cycle de vie d'un abonnement :
 *   ESSAI (30 j) → ACTIF (payé) → EN_RETARD (fin dépassée, 7 j de grâce) → SUSPENDU (lecture seule) ; RESILIE sur décision.
 * Un paiement prolonge la période depuis la fin courante (ou depuis aujourd'hui si elle est passée).
 */
import { ajouterMois, ecartJours, jourDouala } from './dates.js';

export const GRACE = 7;
export type Statut = 'ESSAI' | 'ACTIF' | 'EN_RETARD' | 'SUSPENDU' | 'RESILIE';

/** Statut que la date impose (sans toucher à RESILIE ni à une suspension décidée avant l'échéance). */
export function statutDuJour(statut: Statut, fin: string, jour = jourDouala()): Statut {
  if (statut === 'RESILIE') return statut;
  const r = ecartJours(jour, fin);
  if (r >= 0) return statut === 'EN_RETARD' ? 'ACTIF' : statut;
  if (statut === 'SUSPENDU') return statut;
  return r < -GRACE ? 'SUSPENDU' : 'EN_RETARD';
}

/** Statut d'un essai échu : pas de grâce payée, mais 7 jours pour choisir une formule avant la lecture seule. */
export function statutEssaiDuJour(fin: string, jour = jourDouala()): Statut {
  const r = ecartJours(jour, fin);
  return r >= 0 ? 'ESSAI' : r < -GRACE ? 'SUSPENDU' : 'EN_RETARD';
}

export function statutCalcule(statut: Statut, fin: string, jour = jourDouala()): Statut {
  return statut === 'ESSAI' ? statutEssaiDuJour(fin, jour) : statutDuJour(statut, fin, jour);
}

/** Nouvelle fin de période après le paiement de `mois` mois. */
export function prolonger(fin: string, mois: number, jour = jourDouala()) {
  const depart = ecartJours(jour, fin) >= 0 ? fin : jour;
  return ajouterMois(depart, mois);
}
