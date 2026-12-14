/**
 * Profil de la structure courante, vu de l'application :
 *   GET /api/structure   nom, sigle, coordonnées, logo, couleur (tous les membres)
 *   PUT /api/structure   modification par la direction (premier rôle du produit) ou un administrateur IBTech
 */
import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { spec } from '@ibconsole/shared';
import type { Db } from '../db/client.js';
import { journal, organisations } from '../db/core.js';
import { PLATFORM_ADMIN } from '../auth/ibkeys.js';
import { HttpError } from '../lib/http.js';
import { colonnesProfil, lireProfil, profilSchema } from '../lib/profil.js';

export function structureRouter(db: Db) {
  const r = Router();
  r.get('/structure', async (req, res) => {
    const [o] = await db.select().from(organisations).where(eq(organisations.id, req.org!.id));
    res.json({ slug: o!.slug, ...lireProfil(o!) });
  });
  r.put('/structure', async (req, res) => {
    if (req.org!.role !== spec.roles[0] && req.org!.role !== PLATFORM_ADMIN) throw new HttpError(403, 'Réservé à la direction de la structure');
    const p = profilSchema.parse(req.body);
    const [o] = await db.update(organisations).set(colonnesProfil(p)).where(eq(organisations.id, req.org!.id)).returning();
    await db.insert(journal).values({ organisationId: o!.id, userId: req.user!.id, action: 'UPDATE', entite: 'Organisation', entiteId: o!.id, details: { champs: Object.keys(colonnesProfil(p)) } });
    res.json({ slug: o!.slug, ...lireProfil(o!) });
  });
  return r;
}
