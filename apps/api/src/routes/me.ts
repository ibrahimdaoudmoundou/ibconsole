import { Router } from 'express';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { spec } from '@ibconsole/shared';
import type { Db } from '../db/client.js';
import { membres, organisations } from '../db/core.js';
import { hasAnyRole, PLATFORM_ADMIN } from '../auth/ibkeys.js';
import { HttpError } from '../lib/http.js';
import { config } from '../config.js';

const DIRECTION = spec.roles[0]!;

export function meRouter(db: Db) {
  const r = Router();

  /** Profil + organisations accessibles. Rattache les invitations en attente à ce compte (même e-mail). */
  r.get('/me', async (req, res) => {
    const user = req.user!;
    if (user.email) {
      await db
        .update(membres)
        .set({ userId: user.id, nom: user.name || undefined })
        .where(and(isNull(membres.userId), sql`lower(${membres.email}) = lower(${user.email})`));
    }
    const orgs = user.roles.includes(PLATFORM_ADMIN)
      ? (await db.select().from(organisations).orderBy(organisations.nom)).map((o) => ({ ...o, role: PLATFORM_ADMIN }))
      : await db
          .select({ id: organisations.id, slug: organisations.slug, nom: organisations.nom, ville: organisations.ville, devise: organisations.devise, langue: organisations.langue, actif: organisations.actif, createdAt: organisations.createdAt, telephone: organisations.telephone, sigle: organisations.sigle, logo: organisations.logo, couleur: organisations.couleur, abonnementStatut: organisations.abonnementStatut, abonnementFin: organisations.abonnementFin, abonnementFormule: organisations.abonnementFormule, utilisateursMax: organisations.utilisateursMax, role: membres.role })
          .from(membres)
          .innerJoin(organisations, eq(membres.organisationId, organisations.id))
          .where(and(eq(membres.userId, user.id), eq(membres.actif, true), eq(organisations.actif, true)))
          .orderBy(organisations.nom);
    res.json({ user, organisations: orgs, canCreateOrganisation: hasAnyRole(user, [DIRECTION]), consoleUrl: config.CONSOLE_URL });
  });

  /** Création d'une structure : le créateur en devient le responsable. */
  r.post('/organisations', async (req, res) => {
    const user = req.user!;
    if (!hasAnyRole(user, [DIRECTION])) throw new HttpError(403, 'Accès refusé');
    const body = z
      .object({
        nom: z.string().trim().min(2).max(160),
        slug: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{1,62}$/, 'Identifiant : minuscules, chiffres et tirets'),
        ville: z.string().trim().max(120).optional(),
        telephone: z.string().trim().max(32).optional(),
        langue: z.enum(['fr', 'en']).default('fr'),
      })
      .parse(req.body);
    const org = await db.transaction(async (tx) => {
      const [o] = await tx.insert(organisations).values(body).returning();
      await tx.insert(membres).values({ organisationId: o!.id, userId: user.id, email: user.email, nom: user.name, role: DIRECTION });
      return o!;
    });
    res.status(201).json(org);
  });

  return r;
}
