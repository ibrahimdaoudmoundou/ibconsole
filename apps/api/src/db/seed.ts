/**
 * Données de démonstration : une organisation « demo » et un responsable invité.
 * Usage : SEED_EMAIL=vous@exemple.com pnpm db:seed
 * Le compte est rattaché à la première connexion IBKeys avec cet e-mail.
 */
import { spec } from '@ibconsole/shared';
import { db, pool } from './client.js';
import { membres, organisations } from './core.js';

const email = process.env.SEED_EMAIL;
if (!email) {
  console.error('Précisez SEED_EMAIL');
  process.exit(1);
}

const [org] = await db
  .insert(organisations)
  .values({ slug: 'demo', nom: 'Démo IBTech Console', ville: 'Yaoundé' })
  .onConflictDoUpdate({ target: organisations.slug, set: { nom: 'Démo IBTech Console' } })
  .returning();
await db
  .insert(membres)
  .values({ organisationId: org!.id, email: email.toLowerCase(), role: spec.roles[0]! })
  .onConflictDoNothing();
console.log(`Organisation « demo » prête ; ${email} y est ${spec.roles[0]}.`);
await pool.end();
