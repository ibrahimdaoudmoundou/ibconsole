/** Équipe d'une organisation : liste, invitation par e-mail, changement de rôle, désactivation. */
import { Router } from 'express';
import { and, count, eq, notInArray } from 'drizzle-orm';
import { z } from 'zod';
import { spec } from '@ibconsole/shared';
import type { Db } from '../db/client.js';
import { journal, membres } from '../db/core.js';
import { canWrite } from '../tenancy/tenant.js';
import { HttpError } from '../lib/http.js';

const DIRECTION = spec.roles[0]!;
const roleEnum = z.enum(spec.roles as unknown as [string, ...string[]]);

export function teamRouter(db: Db) {
  const r = Router();
  const direction = (role: string) => {
    if (!canWrite(role, [DIRECTION])) throw new HttpError(403, 'Réservé à la direction');
  };

  r.get('/', async (req, res) => {
    // Les comptes de l'espace externe (parents, clients…) sont gérés par le produit, pas ici
    const externes = [...(spec.portail?.roles ?? [])];
    const filtre = externes.length ? and(eq(membres.organisationId, req.org!.id), notInArray(membres.role, externes)) : eq(membres.organisationId, req.org!.id);
    res.json(await db.select().from(membres).where(filtre).orderBy(membres.nom));
  });

  r.post('/', async (req, res) => {
    direction(req.org!.role);
    const body = z.object({ email: z.email().toLowerCase(), nom: z.string().trim().max(160).optional(), role: roleEnum }).parse(req.body);
    const max = req.org!.abonnement.utilisateursMax;
    if (max && !(spec.portail?.roles ?? []).includes(body.role)) {
      const externes = [...(spec.portail?.roles ?? [])];
      const [n] = await db.select({ n: count() }).from(membres).where(and(eq(membres.organisationId, req.org!.id), eq(membres.actif, true), ...(externes.length ? [notInArray(membres.role, externes)] : [])));
      if ((n?.n ?? 0) >= max) throw new HttpError(402, `Votre formule comprend ${max} utilisateurs : passez à la formule supérieure dans IBTech Console pour en ajouter.`);
    }
    const [m] = await db.insert(membres).values({ ...body, organisationId: req.org!.id }).returning();
    await db.insert(journal).values({ organisationId: req.org!.id, userId: req.user!.id, action: 'INVITE', entite: 'Membre', entiteId: m!.id, details: body });
    res.status(201).json(m);
  });

  r.patch('/:id', async (req, res) => {
    direction(req.org!.role);
    const body = z.object({ role: roleEnum.optional(), actif: z.boolean().optional() }).parse(req.body);
    const [m] = await db
      .update(membres)
      .set(body)
      .where(and(eq(membres.id, req.params.id), eq(membres.organisationId, req.org!.id), ...(spec.portail?.roles.length ? [notInArray(membres.role, [...spec.portail.roles])] : [])))
      .returning();
    if (!m) throw new HttpError(404, 'Membre introuvable');
    await db.insert(journal).values({ organisationId: req.org!.id, userId: req.user!.id, action: 'UPDATE', entite: 'Membre', entiteId: m.id, details: body });
    res.json(m);
  });

  return r;
}
