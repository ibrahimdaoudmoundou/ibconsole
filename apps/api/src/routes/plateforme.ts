/**
 * API plateforme : appelée par IBTech Console (serveur à serveur), jamais par un navigateur.
 * Authentification : `Authorization: Bearer <CONSOLE_CLE>` (secret propre à ce produit, ≥ 32 caractères).
 *   POST /api/plateforme/organisations                 crée une structure et son responsable (idempotent par slug)
 *   PUT  /api/plateforme/organisations/:slug/abonnement   met à jour l'état d'abonnement
 *   PUT  /api/plateforme/organisations/:slug/profil       identité : nom, sigle, coordonnées, logo, couleur
 *   POST /api/plateforme/organisations/:slug/demonstration  fiches de démonstration (une fois)
 *   GET  /api/plateforme/organisations/:slug           résumé (profil, membres, abonnement)
 *   GET  /api/plateforme/roles                         rôles du produit (personnel et espace externe)
 *   GET  /api/plateforme/organisations/:slug/membres   membres de la structure
 *   POST /api/plateforme/organisations/:slug/membres   invitation (e-mail + rôle), dans la limite de la formule
 *   PATCH /api/plateforme/organisations/:slug/membres/:id   rôle ou activation
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { and, count, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { spec } from '@ibconsole/shared';
import type { Db } from '../db/client.js';
import { journal, membres, organisations } from '../db/core.js';
import { config } from '../config.js';
import { HttpError } from '../lib/http.js';
import { STATUTS_ABONNEMENT } from '../lib/abonnement.js';
import { colonnesProfil, lireProfil, profilSchema } from '../lib/profil.js';
import { dejaSemee, semerDemonstration } from '../lib/demonstration.js';

const DIRECTION = spec.roles[0]!;
const empreinte = (s: string) => createHash('sha256').update(s).digest();

export const cleConsole: RequestHandler = (req, res, next) => {
  const attendu = config.CONSOLE_CLE;
  if (!attendu) return res.status(404).json({ error: 'Route inconnue' });
  const h = req.headers.authorization ?? '';
  const recu = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!recu || !timingSafeEqual(empreinte(recu), empreinte(attendu))) return res.status(401).json({ error: 'Clé de plateforme invalide' });
  next();
};

const abonnementSchema = z.object({
  statut: z.enum(STATUTS_ABONNEMENT),
  fin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  formule: z.string().trim().max(40).nullish(),
  utilisateursMax: z.number().int().positive().nullish(),
});
const versColonnes = (a: z.infer<typeof abonnementSchema>) => ({ abonnementStatut: a.statut, abonnementFin: a.fin, abonnementFormule: a.formule ?? null, utilisateursMax: a.utilisateursMax ?? null });

export function plateformeRouter(db: Db) {
  const r = Router();
  r.use(cleConsole);

  r.post('/organisations', async (req, res) => {
    const b = z.object({
      slug: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{1,62}$/),
      nom: z.string().trim().min(2).max(160),
      ville: z.string().trim().max(120).nullish(),
      telephone: z.string().trim().max(32).nullish(),
      langue: z.enum(['fr', 'en']).default('fr'),
      responsable: z.object({ userId: z.string().max(64).nullish(), email: z.email().toLowerCase(), nom: z.string().trim().max(160).nullish() }),
      abonnement: abonnementSchema,
      profil: profilSchema.omit({ nom: true, ville: true, telephone: true, langue: true }).nullish(),
    }).parse(req.body);
    const out = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`org:${b.slug}`}))`);
      const [existe] = await tx.select().from(organisations).where(eq(organisations.slug, b.slug));
      if (existe) {
        const [resp] = await tx.select().from(membres).where(and(eq(membres.organisationId, existe.id), sql`lower(${membres.email}) = ${b.responsable.email}`, eq(membres.role, DIRECTION)));
        if (!resp) throw new HttpError(409, 'Cet identifiant de structure est déjà pris');
        await tx.update(organisations).set(versColonnes(b.abonnement)).where(eq(organisations.id, existe.id));
        return { organisation: existe, cree: false };
      }
      const [o] = await tx.insert(organisations).values({ slug: b.slug, nom: b.nom, ville: b.ville ?? null, telephone: b.telephone ?? null, langue: b.langue, ...(b.profil ? colonnesProfil(b.profil) : {}), ...versColonnes(b.abonnement) }).returning();
      await tx.insert(membres).values({ organisationId: o!.id, userId: b.responsable.userId ?? null, email: b.responsable.email, nom: b.responsable.nom ?? null, role: DIRECTION });
      await tx.insert(journal).values({ organisationId: o!.id, userId: 'console', action: 'CREATE', entite: 'Organisation', entiteId: o!.id, details: { par: 'IBTech Console', abonnement: b.abonnement } });
      return { organisation: o!, cree: true };
    });
    res.status(out.cree ? 201 : 200).json({ slug: out.organisation.slug, id: out.organisation.id, cree: out.cree });
  });

  r.put('/organisations/:slug/abonnement', async (req, res) => {
    const a = abonnementSchema.parse(req.body);
    const [o] = await db.update(organisations).set(versColonnes(a)).where(eq(organisations.slug, String(req.params.slug))).returning();
    if (!o) throw new HttpError(404, 'Structure introuvable');
    await db.insert(journal).values({ organisationId: o.id, userId: 'console', action: 'UPDATE', entite: 'Abonnement', entiteId: o.id, details: { par: 'IBTech Console', ...a } });
    res.json({ ok: true });
  });

  r.put('/organisations/:slug/profil', async (req, res) => {
    const p = profilSchema.parse(req.body);
    const [o] = await db.update(organisations).set(colonnesProfil(p)).where(eq(organisations.slug, String(req.params.slug))).returning();
    if (!o) throw new HttpError(404, 'Structure introuvable');
    await db.insert(journal).values({ organisationId: o.id, userId: 'console', action: 'UPDATE', entite: 'Organisation', entiteId: o.id, details: { par: 'IBTech Console', champs: Object.keys(colonnesProfil(p)) } });
    res.json(lireProfil(o));
  });

  /** Données de démonstration pour une structure (une seule fois, sauf { force: true } ou { seulement: [entités] }). */
  r.post('/organisations/:slug/demonstration', async (req, res) => {
    const { force, parEntite, seulement } = z.object({ force: z.boolean().default(false), parEntite: z.number().int().min(1).max(10).default(4), seulement: z.array(z.string().max(60)).max(20).optional() }).parse(req.body ?? {});
    const [o] = await db.select().from(organisations).where(eq(organisations.slug, String(req.params.slug)));
    if (!o) throw new HttpError(404, 'Structure introuvable');
    if (seulement?.length) {
      const inconnues = seulement.filter((nom) => !spec.entities.some((e) => e.name === nom));
      if (inconnues.length) throw new HttpError(400, `Entités inconnues : ${inconnues.join(', ')}`);
    } else if (!force && (await dejaSemee(db, o.id))) throw new HttpError(409, 'Données de démonstration déjà créées pour cette structure');
    res.status(201).json(await semerDemonstration(db, o, parEntite, seulement));
  });

  r.get('/organisations/:slug', async (req, res) => {
    const [o] = await db.select().from(organisations).where(eq(organisations.slug, String(req.params.slug)));
    if (!o) throw new HttpError(404, 'Structure introuvable');
    const [n] = await db.select({ n: count() }).from(membres).where(and(eq(membres.organisationId, o.id), eq(membres.actif, true)));
    res.json({ slug: o.slug, nom: o.nom, profil: lireProfil(o), actif: o.actif, creeLe: o.createdAt, membres: n?.n ?? 0, abonnement: { statut: o.abonnementStatut, fin: o.abonnementFin, formule: o.abonnementFormule, utilisateursMax: o.utilisateursMax } });
  });

  r.get('/roles', (_req, res) => res.json({ personnel: spec.roles, externes: spec.portail?.roles ?? [] }));

  const structure = async (slug: string) => {
    const [o] = await db.select().from(organisations).where(eq(organisations.slug, slug));
    if (!o) throw new HttpError(404, 'Structure introuvable');
    return o;
  };
  const tousRoles = [...spec.roles, ...(spec.portail?.roles ?? [])] as [string, ...string[]];

  r.get('/organisations/:slug/membres', async (req, res) => {
    const o = await structure(String(req.params.slug));
    res.json(await db.select({ id: membres.id, userId: membres.userId, email: membres.email, nom: membres.nom, role: membres.role, actif: membres.actif, createdAt: membres.createdAt }).from(membres).where(eq(membres.organisationId, o.id)).orderBy(membres.email));
  });

  r.post('/organisations/:slug/membres', async (req, res) => {
    const o = await structure(String(req.params.slug));
    const b = z.object({ email: z.email().toLowerCase(), nom: z.string().trim().max(160).nullish(), role: z.enum(tousRoles), userId: z.string().max(64).nullish() }).parse(req.body);
    const externes = spec.portail?.roles ?? [];
    if (o.utilisateursMax && !externes.includes(b.role)) {
      const actifs = (await db.select({ role: membres.role }).from(membres).where(and(eq(membres.organisationId, o.id), eq(membres.actif, true)))).filter((m) => !externes.includes(m.role)).length;
      if (actifs >= o.utilisateursMax) throw new HttpError(402, `La formule comprend ${o.utilisateursMax} utilisateurs`);
    }
    const [deja] = await db.select().from(membres).where(and(eq(membres.organisationId, o.id), sql`lower(${membres.email}) = ${b.email}`));
    if (deja) throw new HttpError(409, 'Déjà membre de cette structure');
    const [m] = await db.insert(membres).values({ organisationId: o.id, email: b.email, nom: b.nom ?? null, role: b.role, userId: b.userId ?? null }).returning();
    await db.insert(journal).values({ organisationId: o.id, userId: 'console', action: 'CREATE', entite: 'Membre', entiteId: m!.id, details: { par: 'IBTech Console', email: b.email, role: b.role } });
    res.status(201).json(m);
  });

  r.patch('/organisations/:slug/membres/:id', async (req, res) => {
    const o = await structure(String(req.params.slug));
    const b = z.object({ role: z.enum(tousRoles).optional(), actif: z.boolean().optional() }).parse(req.body);
    const [m] = await db.update(membres).set(b).where(and(eq(membres.organisationId, o.id), eq(membres.id, z.uuid().parse(req.params.id)))).returning();
    if (!m) throw new HttpError(404, 'Membre introuvable');
    await db.insert(journal).values({ organisationId: o.id, userId: 'console', action: 'UPDATE', entite: 'Membre', entiteId: m.id, details: { par: 'IBTech Console', ...b } });
    res.json(m);
  });

  return r;
}
