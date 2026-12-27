/**
 * IBTech Console — espace client (compte IBKeys connecté, hors structure IBTech), monté sous /api :
 *   GET  /compte                                   mes entreprises, abonnements, factures, licences, tickets
 *   POST /compte/essai                             demande d'essai gratuit (validée par l'équipe IBTech avant création)
 *   POST /compte/abonnements/:id/renouveler        facture de renouvellement (formule et périodicité au choix)
 *   POST /compte/factures/:id/payer                paiement MTN MoMo / Orange Money
 *   GET  /compte/paiements/:id                     suivi du paiement (relu chez l'opérateur)
 *   GET  /compte/factures/:id/pdf                  facture PDF
 *   POST /compte/tickets                           demande d'assistance
 * Un client ne voit que les entreprises dont il est titulaire (compte IBKeys rattaché par l'essai ou par IBTech).
 */
import { Router, type Request } from 'express';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { tAbonnement, tClient, tFacture, tFormule, tLicence, tPaiement, tProduit, tTicket, ticketMessages } from '../db/schema.js';
import { HttpError } from '../lib/http.js';
import { nextNumber } from '../lib/numbering.js';
import { cataloguePublic, assurerCatalogue, facturerRenouvellement, orgIbtech } from '../console/service.js';
import { deposerDemande } from '../console/essais.js';
import { payerFacture, verifierPaiement } from '../console/paiements.js';
import { facturePdf } from '../console/facture-pdf.js';

async function mesClients(db: Db, req: Request) {
  const org = await orgIbtech(db);
  const u = req.user!;
  // Rattachement par le compte IBKeys (sub) uniquement : un e-mail non vérifié ne donne accès à rien
  const cs = await db.select().from(tClient).where(and(eq(tClient.organisationId, org.id), eq(tClient.proprietaireId, u.id)));
  return { org, clients: cs };
}

async function factureDuClient(db: Db, req: Request, id: string) {
  const { org, clients } = await mesClients(db, req);
  const [f] = await db.select().from(tFacture).where(and(eq(tFacture.organisationId, org.id), eq(tFacture.id, z.uuid().parse(id))));
  if (!f || !clients.some((c) => c.id === f.clientId)) throw new HttpError(404, 'Facture introuvable');
  return { org, facture: f, client: clients.find((c) => c.id === f.clientId)! };
}

export function compteRouter(db: Db) {
  const r = Router();

  r.get('/compte', async (req, res) => {
    const { org, clients } = await mesClients(db, req);
    await assurerCatalogue(db, org.id);
    const ids = clients.map((c) => c.id);
    const abonnements = ids.length ? await db.select({ ab: tAbonnement, produit: tProduit.nom, code: tProduit.code, adresse: tProduit.adresse, formule: tFormule.nom, formuleCode: tFormule.code, prixMensuel: tFormule.prixMensuel, prixAnnuel: tFormule.prixAnnuel }).from(tAbonnement).innerJoin(tProduit, eq(tProduit.id, tAbonnement.produitId)).innerJoin(tFormule, eq(tFormule.id, tAbonnement.formuleId)).where(inArray(tAbonnement.clientId, ids)).orderBy(tProduit.nom) : [];
    const factures = ids.length ? await db.select().from(tFacture).where(and(inArray(tFacture.clientId, ids), sql`${tFacture.statut} <> 'ANNULEE'`)).orderBy(desc(tFacture.createdAt)) : [];
    const licences = ids.length ? await db.select({ l: tLicence, produit: tProduit.nom }).from(tLicence).innerJoin(tProduit, eq(tProduit.id, tLicence.produitId)).where(inArray(tLicence.clientId, ids)) : [];
    const tickets = ids.length ? await db.select().from(tTicket).where(inArray(tTicket.clientId, ids)).orderBy(desc(tTicket.createdAt)).limit(30) : [];
    res.json({
      utilisateur: { nom: req.user!.name, email: req.user!.email },
      clients: clients.map((c) => ({ id: c.id, nom: c.nom, telephone: c.telephone, email: c.email, ville: c.ville, titulaire: c.proprietaireId === req.user!.id })),
      abonnements: abonnements.map((x) => ({ ...x.ab, produit: x.produit, produitCode: x.code, adresse: x.adresse, formule: x.formule, formuleCode: x.formuleCode, prixMensuel: x.prixMensuel, prixAnnuel: x.prixAnnuel })),
      factures, licences: licences.map((x) => ({ ...x.l, cle: x.l.cle ? `${x.l.cle.slice(0, 4)}…${x.l.cle.slice(-4)}` : null, produit: x.produit })), tickets,
      catalogue: await cataloguePublic(db, org.id),
    });
  });

  r.post('/compte/essai', async (req, res) => {
    const b = z.object({
      produit: z.string().trim().max(40),
      formule: z.enum(['ESSENTIEL', 'PRO', 'ENTREPRISE']).default('PRO'),
      etablissement: z.string().trim().min(2).max(160),
      slug: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{1,62}$/, 'Identifiant : minuscules, chiffres et tirets'),
      ville: z.string().trim().max(120).nullish(),
      telephone: z.string().trim().min(8).max(32),
      client: z.object({ nom: z.string().trim().max(160).nullish(), type: z.enum(['ENTREPRISE', 'ADMINISTRATION', 'ONG', 'EGLISE', 'ECOLE', 'CLINIQUE', 'PARTICULIER', 'AUTRE']).nullish(), niu: z.string().trim().max(40).nullish() }).nullish(),
    }).parse(req.body);
    // Comme sur la vitrine : la demande est examinée par l'équipe IBTech avant toute création
    if (!req.user!.email) throw new HttpError(400, 'Votre compte IBKeys doit avoir une adresse e-mail');
    res.status(201).json(await deposerDemande(db, { produit: b.produit, formule: b.formule, etablissement: b.etablissement, slug: b.slug, typeStructure: b.client?.type ?? null,
      ville: b.ville ?? null, nom: req.user!.name || b.client?.nom || b.etablissement, email: req.user!.email, telephone: b.telephone, ip: req.ip ?? null }));
  });

  r.post('/compte/abonnements/:id/renouveler', async (req, res) => {
    const { org, clients } = await mesClients(db, req);
    const [ab] = await db.select().from(tAbonnement).where(and(eq(tAbonnement.organisationId, org.id), eq(tAbonnement.id, z.uuid().parse(req.params.id))));
    if (!ab || !clients.some((c) => c.id === ab.clientId)) throw new HttpError(404, 'Abonnement introuvable');
    const b = z.object({ cycle: z.enum(['MENSUEL', 'ANNUEL']), formule: z.enum(['ESSENTIEL', 'PRO', 'ENTREPRISE']).nullish() }).parse(req.body);
    // Le client choisit une formule par son code, parmi celles de l'application de cet abonnement
    let formuleId: string | null = null;
    if (b.formule) {
      const [f] = await db.select({ id: tFormule.id }).from(tFormule).where(and(eq(tFormule.produitId, ab.produitId), eq(tFormule.code, b.formule), eq(tFormule.actif, true)));
      if (!f) throw new HttpError(400, 'Formule indisponible');
      formuleId = f.id;
    }
    res.status(201).json(await facturerRenouvellement(db, org.id, ab.id, { cycle: b.cycle, formuleId, auteur: req.user!.id }));
  });

  r.post('/compte/factures/:id/payer', async (req, res) => {
    const { org, facture, client } = await factureDuClient(db, req, String(req.params.id));
    const b = z.object({ methode: z.enum(['MTN_MOMO', 'ORANGE_MONEY']), telephone: z.string().trim().min(8).max(32) }).parse(req.body);
    res.status(201).json(await payerFacture(db, org.id, facture.id, { ...b, auteur: req.user!.id, client: { nom: client.nom, email: client.email } }));
  });

  r.get('/compte/paiements/:id', async (req, res) => {
    const { org, clients } = await mesClients(db, req);
    const [p] = await db.select({ p: tPaiement, clientId: tFacture.clientId }).from(tPaiement).innerJoin(tFacture, eq(tFacture.id, tPaiement.factureId)).where(and(eq(tPaiement.organisationId, org.id), eq(tPaiement.id, z.uuid().parse(req.params.id))));
    if (!p || !clients.some((c) => c.id === p.clientId)) throw new HttpError(404, 'Paiement introuvable');
    res.json(await verifierPaiement(db, org.id, p.p.id));
  });

  r.get('/compte/factures/:id/pdf', async (req, res) => {
    const { org, facture } = await factureDuClient(db, req, String(req.params.id));
    res.set('Content-Type', 'application/pdf').set('Content-Disposition', `inline; filename="${facture.numero}.pdf"`).send(await facturePdf(db, org.id, facture.id));
  });

  r.post('/compte/tickets', async (req, res) => {
    const { org, clients } = await mesClients(db, req);
    const b = z.object({ clientId: z.uuid(), produitId: z.uuid().nullish(), objet: z.string().trim().min(3).max(200), description: z.string().trim().min(5).max(4000), priorite: z.enum(['NORMALE', 'HAUTE', 'BLOQUANTE']).default('NORMALE') }).parse(req.body);
    if (!clients.some((c) => c.id === b.clientId)) throw new HttpError(404, 'Client introuvable');
    const numero = await nextNumber(db, org.id, 'Ticket.numero', 'TIC');
    const qui = req.user!.name || req.user!.email || 'Client';
    const [t] = await db.insert(tTicket).values({ organisationId: org.id, createdBy: req.user!.id, numero, clientId: b.clientId, produitId: b.produitId ?? null, objet: b.objet, description: b.description, priorite: b.priorite, statut: 'OUVERT', origine: 'ESPACE_CLIENT', auteur: qui, auteurEmail: req.user!.email ?? null, aRepondre: true, dernierMessage: new Date().toISOString() } as typeof tTicket.$inferInsert).returning();
    await db.insert(ticketMessages).values({ organisationId: org.id, ticketId: t!.id, deIbtech: false, auteur: qui, texte: b.description });
    res.status(201).json(t);
  });

  /** Fil d'un ticket de l'espace client (sans les notes internes d'IBTech), et relance. */
  async function ticketDuClient(req: Parameters<typeof mesClients>[1], id: string) {
    const { org, clients } = await mesClients(db, req);
    const [t] = await db.select().from(tTicket).where(and(eq(tTicket.organisationId, org.id), eq(tTicket.id, z.uuid().parse(id))));
    if (!t || !clients.some((c) => c.id === t.clientId)) throw new HttpError(404, 'Ticket introuvable');
    return { org, t };
  }
  r.get('/compte/tickets/:id', async (req, res) => {
    const { t } = await ticketDuClient(req, String(req.params.id));
    const messages = await db.select().from(ticketMessages).where(and(eq(ticketMessages.ticketId, t.id), eq(ticketMessages.interne, false))).orderBy(ticketMessages.createdAt);
    res.json({ ...t, messages: messages.map((m) => ({ id: m.id, deIbtech: m.deIbtech, auteur: m.auteur, texte: m.texte, genre: m.genre, lien: m.lien, createdAt: m.createdAt })) });
  });
  r.post('/compte/tickets/:id/messages', async (req, res) => {
    const { org, t } = await ticketDuClient(req, String(req.params.id));
    if (t.statut === 'FERME') throw new HttpError(409, 'Ticket fermé : ouvrez-en un nouveau');
    const { texte } = z.object({ texte: z.string().trim().min(1).max(8000) }).parse(req.body);
    await db.insert(ticketMessages).values({ organisationId: org.id, ticketId: t.id, deIbtech: false, auteur: req.user!.name || req.user!.email || 'Client', texte });
    await db.update(tTicket).set({ aRepondre: true, dernierMessage: new Date().toISOString(), statut: t.statut === 'OUVERT' ? 'OUVERT' : 'EN_COURS' }).where(eq(tTicket.id, t.id));
    res.status(201).json({ ok: true });
  });

  return r;
}
