/**
 * Numérotation atomique par organisation : FAC-2026-00001, REC-2026-00002…
 * Le compteur repart à 1 chaque année (clé = entité.champ.année). Sûr en concurrence :
 * un seul INSERT … ON CONFLICT DO UPDATE incrémente et renvoie la valeur.
 */
import { sql } from 'drizzle-orm';
import { compteurs } from '../db/core.js';

type Executor = { insert: typeof import('../db/client.js').db.insert };

export async function nextValue(db: Executor, organisationId: string, cle: string): Promise<number> {
  const [row] = await db
    .insert(compteurs)
    .values({ organisationId, cle, valeur: 1 })
    .onConflictDoUpdate({ target: [compteurs.organisationId, compteurs.cle], set: { valeur: sql`${compteurs.valeur} + 1` } })
    .returning({ valeur: compteurs.valeur });
  return row!.valeur;
}

export async function nextNumber(db: Executor, organisationId: string, cle: string, prefix: string, date = new Date()) {
  const year = date.getFullYear();
  const n = await nextValue(db, organisationId, `${cle}.${year}`);
  return `${prefix}-${year}-${String(n).padStart(5, '0')}`;
}
