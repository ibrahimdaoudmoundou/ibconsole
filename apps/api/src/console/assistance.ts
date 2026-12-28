/**
 * Assistance (tickets) : les structures écrivent depuis leur application (ou depuis l'espace client),
 * l'équipe IBTech répond depuis la console en voyant l'application, l'établissement (locataire) et l'entreprise.
 *
 * Deux routeurs :
 *   produitsRouter  /api/public/assistance   appelé par les applications, clé du produit (Bearer + X-Produit)
 *   equipeRouter    /api/cs/tickets…          équipe IBTech (structure « ibtech »)
 */
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, type Request } from 'express';
import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { journal } from '../db/core.js';
import { tAbonnement, tArticle, tClient, tDemande, tProduit, tTicket, ticketMessages } from '../db/schema.js';
import { HttpError } from '../lib/http.js';
import { nextNumber } from '../lib/numbering.js';
import { canWrite } from '../tenancy/tenant.js';
import { ajouterJours, jourDouala } from './dates.js';
import { cleProduit, reglages } from './reglages.js';
import { orgIbtech } from './service.js';
import { envoyerMessage } from './messages.js';
import { assurerArticles } from './aide.js';

let aideAssuree = false;
async function aidePrete(db: Db, orgId: string) { if (!aideAssuree) { await assurerArticles(db, orgId); aideAssuree = true; } }

export const STATUTS_TICKET = ['OUVERT', 'EN_COURS', 'ATTENTE_CLIENT', 'RESOLU', 'FERME'] as const;
const maintenant = () => new Date().toISOString();
const texte = z.string().trim().min(1).max(8000);

/** Vérifie la clé d'un produit : `Authorization: Bearer <clé>` et `X-Produit: <code>`. */
export function produitAppelant(req: Request): string {
  const code = String(req.get('x-produit') ?? '').toLowerCase();
  const attendu = /^[a-z0-9-]{2,40}$/.test(code) ? cleProduit(code) : null;
  const recu = (req.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!attendu) throw new HttpError(401, 'Produit inconnu');
  const a = Buffer.from(attendu), b = Buffer.from(recu);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new HttpError(401, 'Clé du produit invalide');
  return code;
}

/** Ticket vu par le client : sans notes internes ni champs de gestion (l'adresse de l'auteur permet aux applications grand public de ne montrer à chacun que ses tickets). */
const pourClient = (t: typeof tTicket.$inferSelect) => ({
  id: t.id, numero: t.numero, objet: t.objet, description: t.description, priorite: t.priorite, statut: t.statut,
  auteur: t.auteur, auteurEmail: t.auteurEmail, createdAt: t.createdAt, dernierMessage: t.dernierMessage, enAttenteDeVous: t.statut === 'ATTENTE_CLIENT',
});

async function fil(db: Db, ticketId: string, avecInternes: boolean) {
  return db.select().from(ticketMessages)
    .where(avecInternes ? eq(ticketMessages.ticketId, ticketId) : and(eq(ticketMessages.ticketId, ticketId), eq(ticketMessages.interne, false)))
    .orderBy(asc(ticketMessages.createdAt));
}

export function produitsRouter(db: Db) {
  const r = Router();
  const structure = z.object({ slug: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{1,62}$/), nom: z.string().trim().min(1).max(160) });
  const auteur = z.object({ nom: z.string().trim().max(160).nullish(), email: z.email().max(160).nullish(), role: z.string().max(40).nullish() });

  /** Contexte : produit appelant, structure IBTech, et le ticket s'il appartient bien à ce produit et à cette structure. */
  async function contexte(req: Request, slug: string, ticketId?: string) {
    const code = produitAppelant(req);
    const org = await orgIbtech(db);
    const [produit] = await db.select().from(tProduit).where(and(eq(tProduit.organisationId, org.id), eq(tProduit.code, code)));
    if (!produit) throw new HttpError(404, 'Produit absent du catalogue');
    if (!ticketId) return { org, produit, ticket: null };
    const [ticket] = await db.select().from(tTicket).where(and(eq(tTicket.organisationId, org.id), eq(tTicket.id, z.uuid().parse(ticketId)), eq(tTicket.produitId, produit.id), eq(tTicket.etablissementSlug, slug)));
    if (!ticket) throw new HttpError(404, 'Ticket introuvable');
    return { org, produit, ticket };
  }

  /** Base de connaissances : articles publiés pour ce produit (ou pour toutes les applications), avec recherche. */
  r.get('/articles', async (req, res) => {
    const q = z.object({ structure: structure.shape.slug, q: z.string().trim().max(120).optional() }).parse(req.query);
    const { org, produit } = await contexte(req, q.structure);
    await aidePrete(db, org.id);
    const conds: SQL[] = [eq(tArticle.organisationId, org.id), eq(tArticle.publie, true), or(eq(tArticle.produitId, produit.id), sql`${tArticle.produitId} is null`)!];
    let rang: SQL<number> | null = null;
    if (q.q) {
      const mots = q.q.split(/\s+/).filter((m) => m.length >= 3).slice(0, 6);
      if (mots.length) {
        const champs = (m: string) => or(ilike(tArticle.titre, `%${m}%`), ilike(tArticle.resume, `%${m}%`), ilike(tArticle.motsCles, `%${m}%`), ilike(tArticle.contenu, `%${m}%`))!;
        conds.push(or(...mots.map(champs))!);
        rang = sql<number>`(${sql.join(mots.map((m) => sql`(case when ${tArticle.titre} ilike ${'%' + m + '%'} then 3 else 0 end + case when ${tArticle.motsCles} ilike ${'%' + m + '%'} then 2 else 0 end + case when ${tArticle.resume} ilike ${'%' + m + '%'} then 1 else 0 end)`), sql` + `)})`; // nosemgrep: raw-html-format -- gabarit SQL Drizzle : valeurs paramétrées, pas de HTML
      }
    }
    const rows = await db.select({ id: tArticle.id, titre: tArticle.titre, resume: tArticle.resume, categorie: tArticle.categorie })
      .from(tArticle).where(and(...conds)).orderBy(...(rang ? [desc(rang)] : []), asc(tArticle.ordre), asc(tArticle.titre)).limit(q.q ? 8 : 50);
    res.json(rows);
  });

  r.get('/articles/:id', async (req, res) => {
    const slug = structure.shape.slug.parse(req.query.structure);
    const { org, produit } = await contexte(req, slug);
    const [a] = await db.select().from(tArticle).where(and(eq(tArticle.organisationId, org.id), eq(tArticle.id, z.uuid().parse(req.params.id)), eq(tArticle.publie, true), or(eq(tArticle.produitId, produit.id), sql`${tArticle.produitId} is null`)));
    if (!a) throw new HttpError(404, 'Article introuvable');
    res.json({ id: a.id, titre: a.titre, resume: a.resume, categorie: a.categorie, contenu: a.contenu, misAJour: a.updatedAt });
  });

  r.get('/tickets', async (req, res) => {
    const slug = structure.shape.slug.parse(req.query.structure);
    const { org, produit } = await contexte(req, slug);
    const rows = await db.select().from(tTicket).where(and(eq(tTicket.organisationId, org.id), eq(tTicket.produitId, produit.id), eq(tTicket.etablissementSlug, slug))).orderBy(desc(tTicket.createdAt)).limit(100);
    res.json(rows.map(pourClient));
  });

  r.get('/tickets/:id', async (req, res) => {
    const slug = structure.shape.slug.parse(req.query.structure);
    const { ticket } = await contexte(req, slug, String(req.params.id));
    const messages = await fil(db, ticket!.id, false);
    res.json({ ...pourClient(ticket!), messages: messages.map((m) => ({ id: m.id, deIbtech: m.deIbtech, auteur: m.deIbtech ? `${m.auteur} · IBTech` : m.auteur, texte: m.texte, genre: m.genre, lien: m.lien, createdAt: m.createdAt })) });
  });

  r.post('/tickets', async (req, res) => {
    const b = z.object({ structure, auteur, objet: z.string().trim().min(3).max(200), description: z.string().trim().min(5).max(8000), priorite: z.enum(['NORMALE', 'HAUTE', 'BLOQUANTE']).default('NORMALE') }).parse(req.body);
    const { org, produit } = await contexte(req, b.structure.slug);
    // Rattachement à l'abonnement (et donc à l'entreprise cliente) quand la structure a été créée par la console
    const [ab] = await db.select({ id: tAbonnement.id, clientId: tAbonnement.clientId }).from(tAbonnement).where(and(eq(tAbonnement.organisationId, org.id), eq(tAbonnement.produitId, produit.id), eq(tAbonnement.slug, b.structure.slug)));
    const numero = await nextNumber(db, org.id, 'Ticket.numero', 'TIC');
    const qui = b.auteur.nom || b.auteur.email || 'Utilisateur';
    const t = await db.transaction(async (tx) => {
      const [t] = await tx.insert(tTicket).values({
        organisationId: org.id, createdBy: `produit:${produit.code}`, numero, produitId: produit.id, etablissement: b.structure.nom, etablissementSlug: b.structure.slug,
        clientId: ab?.clientId ?? null, abonnementId: ab?.id ?? null, objet: b.objet, description: b.description, priorite: b.priorite, statut: 'OUVERT', origine: 'APPLICATION',
        auteur: qui, auteurEmail: b.auteur.email ?? null, aRepondre: true, dernierMessage: maintenant(),
      } as typeof tTicket.$inferInsert).returning();
      await tx.insert(ticketMessages).values({ organisationId: org.id, ticketId: t!.id, deIbtech: false, auteur: qui, texte: b.description });
      return t!;
    });
    res.status(201).json(pourClient(t));
  });

  r.post('/tickets/:id/messages', async (req, res) => {
    const b = z.object({ structure: structure.pick({ slug: true }), auteur, texte }).parse(req.body);
    const { org, ticket } = await contexte(req, b.structure.slug, String(req.params.id));
    if (ticket!.statut === 'FERME') throw new HttpError(409, 'Ticket fermé : ouvrez-en un nouveau');
    const qui = b.auteur.nom || b.auteur.email || 'Utilisateur';
    await db.insert(ticketMessages).values({ organisationId: org.id, ticketId: ticket!.id, deIbtech: false, auteur: qui, texte: b.texte });
    // Le client relance : le ticket repasse « à traiter » (un ticket résolu est rouvert)
    await db.update(tTicket).set({ aRepondre: true, dernierMessage: maintenant(), statut: ticket!.statut === 'OUVERT' ? 'OUVERT' : 'EN_COURS', updatedAt: maintenant() }).where(eq(tTicket.id, ticket!.id));
    res.status(201).json({ ok: true });
  });

  return r;
}

const SUPPORT = ['DIRECTION', 'SUPPORT', 'COMMERCIAL'];

export function equipeRouter(db: Db) {
  const r = Router();
  const exiger = (req: Request) => { if (!canWrite(req.org!.role, SUPPORT)) throw new HttpError(403, 'Action réservée au support'); };

  r.get('/cs/tickets', async (req, res) => {
    const q = z.object({
      statut: z.enum([...STATUTS_TICKET, 'ACTIFS', 'TOUS']).default('ACTIFS'), produit: z.string().max(40).optional(), recherche: z.string().trim().max(80).optional(),
      aRepondre: z.enum(['1', '0']).optional(), client: z.uuid().optional(),
    }).parse(req.query);
    const conds: SQL[] = [eq(tTicket.organisationId, req.org!.id)];
    if (q.statut === 'ACTIFS') conds.push(inArray(tTicket.statut, ['OUVERT', 'EN_COURS', 'ATTENTE_CLIENT']));
    else if (q.statut !== 'TOUS') conds.push(eq(tTicket.statut, q.statut));
    if (q.produit) conds.push(eq(tProduit.code, q.produit));
    if (q.aRepondre === '1') conds.push(eq(tTicket.aRepondre, true));
    if (q.client) conds.push(eq(tTicket.clientId, q.client));
    if (q.recherche) { const m = `%${q.recherche}%`; conds.push(or(ilike(tTicket.objet, m), ilike(tTicket.numero, m), ilike(tTicket.etablissement, m), ilike(tClient.nom, m))!); }
    const rows = await db.select({ t: tTicket, produit: tProduit.nom, produitCode: tProduit.code, client: tClient.nom })
      .from(tTicket).leftJoin(tProduit, eq(tProduit.id, tTicket.produitId)).leftJoin(tClient, eq(tClient.id, tTicket.clientId))
      .where(and(...conds)).orderBy(desc(tTicket.aRepondre), sql`case ${tTicket.priorite} when 'BLOQUANTE' then 0 when 'HAUTE' then 1 else 2 end`, desc(tTicket.dernierMessage), desc(tTicket.createdAt)).limit(200);
    const compte = await db.select({ statut: tTicket.statut, n: sql<number>`count(*)::int` }).from(tTicket).where(eq(tTicket.organisationId, req.org!.id)).groupBy(tTicket.statut);
    res.json({ tickets: rows.map((x) => ({ ...x.t, produit: x.produit, produitCode: x.produitCode, client: x.client })), parStatut: Object.fromEntries(compte.map((c) => [c.statut, c.n])) });
  });

  r.get('/cs/tickets/:id', async (req, res) => {
    const id = z.uuid().parse(req.params.id);
    const [x] = await db.select({ t: tTicket, produit: tProduit.nom, produitCode: tProduit.code, produitAdresse: tProduit.adresse, client: tClient.nom, abonnement: tAbonnement.numero, abonnementStatut: tAbonnement.statut })
      .from(tTicket).leftJoin(tProduit, eq(tProduit.id, tTicket.produitId)).leftJoin(tClient, eq(tClient.id, tTicket.clientId)).leftJoin(tAbonnement, eq(tAbonnement.id, tTicket.abonnementId))
      .where(and(eq(tTicket.organisationId, req.org!.id), eq(tTicket.id, id)));
    if (!x) throw new HttpError(404, 'Ticket introuvable');
    res.json({ ...x.t, produit: x.produit, produitCode: x.produitCode, produitAdresse: x.produitAdresse, client: x.client, abonnement: x.abonnement, abonnementStatut: x.abonnementStatut, messages: await fil(db, id, true) });
  });

  r.post('/cs/tickets/:id/messages', async (req, res) => {
    exiger(req);
    const id = z.uuid().parse(req.params.id);
    const b = z.object({ texte, interne: z.boolean().default(false), statut: z.enum(STATUTS_TICKET).optional() }).parse(req.body);
    const [t] = await db.select().from(tTicket).where(and(eq(tTicket.organisationId, req.org!.id), eq(tTicket.id, id)));
    if (!t) throw new HttpError(404, 'Ticket introuvable');
    await db.insert(ticketMessages).values({ organisationId: req.org!.id, ticketId: id, deIbtech: true, interne: b.interne, auteur: req.user!.name || req.user!.email || 'IBTech', texte: b.texte });
    const statut = b.statut ?? (b.interne ? (t.statut === 'OUVERT' ? 'EN_COURS' : t.statut) : 'ATTENTE_CLIENT');
    await db.update(tTicket).set({ statut, aRepondre: b.interne ? t.aRepondre : false, dernierMessage: b.interne ? t.dernierMessage : maintenant(), reponse: b.interne ? t.reponse : b.texte, updatedAt: maintenant() }).where(eq(tTicket.id, id));
    await db.insert(journal).values({ organisationId: req.org!.id, userId: req.user!.id, action: 'UPDATE', entite: 'Ticket', entiteId: id, details: { action: b.interne ? 'note' : 'reponse', statut } });
    // Le client est prévenu par e-mail de la réponse (si l'envoi d'e-mails est configuré) ; l'échec n'empêche pas la réponse
    if (!b.interne && t.auteurEmail) {
      const [p] = t.produitId ? await db.select({ nom: tProduit.nom, adresse: tProduit.adresse }).from(tProduit).where(eq(tProduit.id, t.produitId)) : [];
      const ou = p ? `dans ${p.nom}, menu « Assistance IBTech »${p.adresse ? ` (${p.adresse}/assistance/${t.id})` : ''}` : 'dans votre espace client IBTech';
      await envoyerMessage({ canal: 'EMAIL', destinataires: [{ nom: t.auteur, email: t.auteurEmail }], objet: `IBTech a répondu : ${t.objet} (${t.numero})`,
        corps: `Bonjour ${t.auteur ?? ''},\n\nIBTech a répondu à votre demande « ${t.objet} » :\n\n${b.texte}\n\nPour répondre ou suivre la demande, ouvrez-la ${ou}.\n\nL'équipe IBTech` }).catch(() => undefined);
    }
    res.status(201).json({ ok: true, statut });
  });

  /** Outils d'assistance disponibles (selon la configuration du serveur). */
  r.get('/cs/assistance/outils', async (req, res) => {
    await aidePrete(db, req.org!.id);
    res.json({ appel: !!reglages.JITSI_URL, priseEnMain: !!reglages.MESHCENTRAL_INVITATION_URL });
  });

  /** Invitation du client : appel (Jitsi) ou assistance à distance (MeshCentral). Le lien apparaît dans le fil du ticket. */
  async function inviter(req: Request, genre: 'APPEL' | 'PRISE_EN_MAIN') {
    exiger(req);
    const id = z.uuid().parse(req.params.id);
    const [t] = await db.select().from(tTicket).where(and(eq(tTicket.organisationId, req.org!.id), eq(tTicket.id, id)));
    if (!t) throw new HttpError(404, 'Ticket introuvable');
    if (t.statut === 'FERME') throw new HttpError(409, 'Ticket fermé');
    let lien: string, texte: string;
    if (genre === 'APPEL') {
      if (!reglages.JITSI_URL) throw new HttpError(503, 'Les appels ne sont pas encore configurés (JITSI_URL)');
      // Salle imprévisible, propre au ticket
      lien = `${reglages.JITSI_URL.replace(/\/$/, '')}/IBTech-${(t.numero ?? t.id.slice(0, 8)).replace(/[^A-Za-z0-9]/g, '')}-${randomBytes(6).toString('hex')}`;
      texte = 'IBTech vous invite à un appel (audio, vidéo et partage d’écran). Cliquez sur « Rejoindre l’appel » : il s’ouvre dans votre navigateur, sans installation.';
    } else {
      if (!reglages.MESHCENTRAL_INVITATION_URL) throw new HttpError(503, 'L’assistance à distance n’est pas encore configurée (MESHCENTRAL_INVITATION_URL)');
      lien = reglages.MESHCENTRAL_INVITATION_URL;
      texte = 'IBTech vous propose une assistance à distance sur votre ordinateur. Rien ne se fait sans votre accord : vous installez l’agent IBTech, vous acceptez chaque session et vous pouvez l’arrêter à tout moment.';
    }
    const qui = req.user!.name || req.user!.email || 'IBTech';
    await db.insert(ticketMessages).values({ organisationId: req.org!.id, ticketId: id, deIbtech: true, auteur: qui, texte, genre, lien });
    await db.update(tTicket).set({ statut: 'ATTENTE_CLIENT', aRepondre: false, dernierMessage: maintenant(), updatedAt: maintenant() }).where(eq(tTicket.id, id));
    await db.insert(journal).values({ organisationId: req.org!.id, userId: req.user!.id, action: 'UPDATE', entite: 'Ticket', entiteId: id, details: { action: genre === 'APPEL' ? 'appel' : 'prise_en_main' } });
    if (t.auteurEmail) {
      await envoyerMessage({ canal: 'EMAIL', destinataires: [{ nom: t.auteur, email: t.auteurEmail }], objet: `${genre === 'APPEL' ? 'Appel IBTech' : 'Assistance à distance IBTech'} : ${t.objet} (${t.numero})`,
        corps: `Bonjour ${t.auteur ?? ''},\n\n${texte}\n\n${genre === 'APPEL' ? 'Rejoindre l’appel' : 'Télécharger l’agent IBTech'} : ${lien}\n\nL'équipe IBTech` }).catch(() => undefined);
    }
    return { ok: true, lien };
  }
  r.post('/cs/tickets/:id/appel', async (req, res) => { res.status(201).json(await inviter(req, 'APPEL')); });
  r.post('/cs/tickets/:id/prise-en-main', async (req, res) => { res.status(201).json(await inviter(req, 'PRISE_EN_MAIN')); });

  r.patch('/cs/tickets/:id', async (req, res) => {
    exiger(req);
    const id = z.uuid().parse(req.params.id);
    const b = z.object({ statut: z.enum(STATUTS_TICKET).optional(), priorite: z.enum(['NORMALE', 'HAUTE', 'BLOQUANTE']).optional() }).parse(req.body);
    const maj: Partial<typeof tTicket.$inferInsert> = { ...b, updatedAt: maintenant() };
    if (b.statut === 'RESOLU' || b.statut === 'FERME') maj.aRepondre = false;
    const [t] = await db.update(tTicket).set(maj).where(and(eq(tTicket.organisationId, req.org!.id), eq(tTicket.id, id))).returning();
    if (!t) throw new HttpError(404, 'Ticket introuvable');
    res.json(t);
  });

  /** Cloche de la console : ce qui attend l'équipe. */
  r.get('/cs/notifications', async (req, res) => {
    const orgId = req.org!.id;
    const jour = jourDouala();
    const tickets = await db.select({ id: tTicket.id, numero: tTicket.numero, objet: tTicket.objet, etablissement: tTicket.etablissement, priorite: tTicket.priorite, date: tTicket.dernierMessage, produit: tProduit.nom })
      .from(tTicket).leftJoin(tProduit, eq(tProduit.id, tTicket.produitId))
      .where(and(eq(tTicket.organisationId, orgId), eq(tTicket.aRepondre, true), inArray(tTicket.statut, ['OUVERT', 'EN_COURS', 'ATTENTE_CLIENT']))).orderBy(desc(tTicket.dernierMessage)).limit(10);
    const demandes = await db.select({ id: tDemande.id, numero: tDemande.numero, type: tDemande.type, nom: tDemande.nom, date: tDemande.createdAt }).from(tDemande)
      .where(and(eq(tDemande.organisationId, orgId), eq(tDemande.statut, 'NOUVELLE'))).orderBy(desc(tDemande.createdAt)).limit(10);
    const echeances = await db.select({ id: tAbonnement.id, numero: tAbonnement.numero, etablissement: tAbonnement.etablissement, fin: tAbonnement.fin, statut: tAbonnement.statut, clientId: tAbonnement.clientId })
      .from(tAbonnement).where(and(eq(tAbonnement.organisationId, orgId), inArray(tAbonnement.statut, ['ESSAI', 'ACTIF', 'EN_RETARD']), sql`${tAbonnement.fin} <= ${ajouterJours(jour, 7)}`)).orderBy(asc(tAbonnement.fin)).limit(10);
    const items = [
      ...tickets.map((t) => ({ type: 'ticket' as const, id: t.id, titre: `${t.numero} · ${t.objet}`, detail: [t.produit, t.etablissement].filter(Boolean).join(' · '), date: t.date, lien: `/assistance/${t.id}`, urgent: t.priorite === 'BLOQUANTE' })),
      ...demandes.map((d) => ({ type: 'demande' as const, id: d.id, titre: `${d.numero} · ${d.type.toLowerCase().replace('_', ' ')}`, detail: d.nom, date: d.date, lien: `/e/Demande/${d.id}`, urgent: false })),
      ...echeances.map((a) => ({ type: 'echeance' as const, id: a.id, titre: `${a.etablissement} · échéance ${a.fin}`, detail: a.statut, date: a.fin, lien: `/clients/${a.clientId}`, urgent: a.statut === 'EN_RETARD' })),
    ];
    res.json({ total: items.length, tickets: tickets.length, demandes: demandes.length, echeances: echeances.length, items });
  });

  return r;
}
