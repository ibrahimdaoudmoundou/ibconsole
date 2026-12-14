/**
 * Vue IBKeys dans la console (espace IBTech), montée sous /api/cs/identites :
 *   GET  /etat                                    liaison IBKeys configurée ? liens généraux
 *   GET  /applications                            applications IBKeys + produit et abonnements correspondants
 *   GET  /applications/:clientId                  rôles, comptes et rôles de chaque compte, connexions récentes
 *   GET  /comptes/:id                             détail : double authentification, sessions, rôles par application
 *   POST /comptes/:id/{activer|desactiver|deconnecter|reinitialiser-2fa|mot-de-passe}
 *   POST /comptes/:id/roles                       attribuer / retirer un rôle d'application
 *   GET  /abonnements/:id                         une entreprise × une application : membres de la structure + leur compte IBKeys
 *   POST /abonnements/:id/membres                 inviter dans la structure (dans la limite de la formule)
 *   PATCH /abonnements/:id/membres/:membreId      rôle local ou retrait de la structure
 * Les actions sur les comptes (actifs pour toutes les applications) sont réservées à DIRECTION et SUPPORT.
 */
import { Router, type Request } from 'express';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { journal } from '../db/core.js';
import { tAbonnement, tProduit } from '../db/schema.js';
import { HttpError } from '../lib/http.js';
import { canWrite } from '../tenancy/tenant.js';
import { contexteAbonnement } from './service.js';
import { exigerIbkeys, ibkeys, liensIbkeys } from './identites.js';
import { produits } from './produits.js';

const exiger = (req: Request, roles: string[]) => { if (!canWrite(req.org!.role, roles)) throw new HttpError(403, 'Action réservée à la direction et au support'); };
const COMPTES = ['DIRECTION', 'SUPPORT'];

export function identitesRouter(db: Db) {
  const r = Router();
  const tracer = (req: Request, action: string, details: Record<string, unknown>) => db.insert(journal).values({ organisationId: req.org!.id, userId: req.user!.id, action: 'UPDATE', entite: 'IBKeys', details: { action, par: req.user!.name, ...details } });

  r.get('/etat', (_req, res) => res.json({ configure: !!ibkeys(), liens: { comptes: liensIbkeys.comptes(), evenements: liensIbkeys.evenements() } }));

  r.get('/applications', async (req, res) => {
    const apps = await exigerIbkeys().applications();
    const ps = await db.select({ id: tProduit.id, code: tProduit.code, nom: tProduit.nom }).from(tProduit).where(eq(tProduit.organisationId, req.org!.id));
    const abs = await db.select({ produitId: tAbonnement.produitId, statut: tAbonnement.statut }).from(tAbonnement).where(eq(tAbonnement.organisationId, req.org!.id));
    res.json(apps.map((a) => {
      const p = ps.find((x) => x.code === a.clientId);
      return { ...a, produit: p ? { code: p.code, nom: p.nom, abonnements: abs.filter((x) => x.produitId === p.id && x.statut !== 'RESILIE').length } : null };
    }));
  });

  r.get('/applications/:clientId', async (req, res) => {
    const api = exigerIbkeys();
    const clientId = z.string().regex(/^[a-z0-9-_.]+$/i).parse(req.params.clientId);
    const app = (await api.applications()).find((a) => a.clientId === clientId);
    if (!app) throw new HttpError(404, 'Application inconnue');
    const [roles, comptes, connexions] = await Promise.all([api.roles(clientId), api.comptesApplication(clientId), api.evenements({ clientId, max: 30 }).catch(() => [])]);
    res.json({ application: { ...app, lienRoles: liensIbkeys.roles(app.id) }, roles, comptes, connexions });
  });

  r.get('/comptes/:id', async (req, res) => {
    const api = exigerIbkeys();
    const id = z.uuid().parse(req.params.id);
    const [compte, connexions] = await Promise.all([api.detail(id), api.evenements({ userId: id, max: 20 }).catch(() => [])]);
    res.json({ compte, connexions });
  });

  r.post('/comptes/:id/roles', async (req, res) => {
    exiger(req, COMPTES);
    const id = z.uuid().parse(req.params.id);
    const b = z.object({ application: z.string().min(1).max(80), role: z.string().min(1).max(80), retirer: z.boolean().default(false) }).parse(req.body);
    await exigerIbkeys().attribuerRole(id, b.application, b.role, b.retirer);
    await tracer(req, b.retirer ? 'retirer-role' : 'attribuer-role', { compte: id, ...b });
    res.json({ ok: true });
  });

  r.post('/comptes/:id/:action', async (req, res) => {
    exiger(req, COMPTES);
    const id = z.uuid().parse(req.params.id);
    const action = z.enum(['activer', 'desactiver', 'deconnecter', 'reinitialiser-2fa', 'mot-de-passe']).parse(req.params.action);
    const api = exigerIbkeys();
    let extra: Record<string, unknown> = {};
    if (action === 'activer' || action === 'desactiver') await api.activer(id, action === 'activer');
    else if (action === 'deconnecter') await api.deconnecter(id);
    else if (action === 'reinitialiser-2fa') extra = { retires: await api.reinitialiserDoubleAuth(id) };
    else extra = { motDePasse: await api.motDePasseProvisoire(id) };
    await tracer(req, action, { compte: id });
    // Le mot de passe provisoire n'est montré qu'une fois et n'est jamais enregistré
    res.json({ ok: true, ...extra });
  });

  r.get('/abonnements/:id', async (req, res) => {
    const c = await contexteAbonnement(db, req.org!.id, z.uuid().parse(req.params.id));
    const cible = { code: c.produit.code, apiUrl: c.produit.apiUrl };
    const [membres, roles] = await Promise.all([produits().membres(cible, c.ab.slug), produits().roles(cible)]).catch((e) => { throw new HttpError(502, e instanceof Error ? e.message : String(e)); });
    const api = ibkeys();
    const comptes = api ? await Promise.all(membres.map(async (m) => {
      try {
        const compte = m.userId ? await api.detail(m.userId).catch(() => null) : await api.compteParEmail(m.email).then((x) => (x ? api.detail(x.id) : null));
        return compte ? { id: compte.id, actif: compte.actif, doubleAuth: compte.doubleAuth, derniereSession: compte.sessions[0]?.derniere ?? null, rolesApplication: compte.rolesParApplication[c.produit.code] ?? [], lien: compte.lien } : null;
      } catch { return null; }
    })) : membres.map(() => null);
    res.json({
      abonnement: c.ab, produit: { code: c.produit.code, nom: c.produit.nom, adresse: c.produit.adresse }, formule: { nom: c.formule.nom, utilisateursMax: c.formule.utilisateursMax }, client: { id: c.client.id, nom: c.client.nom },
      roles, ibkeysConfigure: !!api,
      membres: membres.map((m, i) => ({ ...m, compte: comptes[i] })),
    });
  });

  r.post('/abonnements/:id/membres', async (req, res) => {
    exiger(req, ['DIRECTION', 'SUPPORT', 'COMMERCIAL']);
    const c = await contexteAbonnement(db, req.org!.id, z.uuid().parse(req.params.id));
    const b = z.object({ email: z.email().toLowerCase(), nom: z.string().trim().max(160).nullish(), role: z.string().min(1).max(40) }).parse(req.body);
    const m = await produits().inviter({ code: c.produit.code, apiUrl: c.produit.apiUrl }, c.ab.slug, b).catch((e) => { throw new HttpError(e?.status === 402 || e?.status === 409 ? e.status : 502, e instanceof Error ? e.message : String(e)); });
    await tracer(req, 'inviter', { abonnement: c.ab.numero, email: b.email, role: b.role });
    res.status(201).json(m);
  });

  r.patch('/abonnements/:id/membres/:membreId', async (req, res) => {
    exiger(req, ['DIRECTION', 'SUPPORT']);
    const c = await contexteAbonnement(db, req.org!.id, z.uuid().parse(req.params.id));
    const b = z.object({ role: z.string().min(1).max(40).optional(), actif: z.boolean().optional() }).parse(req.body);
    const m = await produits().modifierMembre({ code: c.produit.code, apiUrl: c.produit.apiUrl }, c.ab.slug, z.uuid().parse(req.params.membreId), b).catch((e) => { throw new HttpError(502, e instanceof Error ? e.message : String(e)); });
    await tracer(req, 'modifier-membre', { abonnement: c.ab.numero, membre: m.email, ...b });
    res.json(m);
  });

  return r;
}

