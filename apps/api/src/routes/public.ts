/**
 * IBTech Console — routes publiques (sans connexion), montées sous /api/public :
 *   GET  /catalogue · GET /catalogue/:code   produits, formules et licences (vitrines des produits, page d'accueil)
 *   POST /demandes                           démo, achat de licence, sur-mesure, contact (depuis les vitrines)
 *   /assistance/…                            tickets des structures, envoyés par leur application (clé du produit)
 *   /connecteur/etat?structure=…             état de l'abonnement, lu par les applications connectées (clé du produit)
 *   POST /paiements/notchpay                 notifications NotchPay (signature vérifiée, statut relu chez l'opérateur)
 * Les vitrines sont sur d'autres sous-domaines de ibtech.click : CORS ouvert à *.ibtech.click pour ces routes.
 */
import { Router } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { adresseLibre, deposerDemande } from '../console/essais.js';
import type { Db } from '../db/client.js';
import { tDemande, tProduit } from '../db/schema.js';
import { logger } from '../lib/logger.js';
import { nextNumber } from '../lib/numbering.js';
import { fournisseurPaiement } from '../payments/index.js';
import { assurerCatalogue, cataloguePublic, orgIbtech, passerEcheances } from '../console/service.js';
import { paiementDepuisNotification, verifierPaiement } from '../console/paiements.js';
import { HttpError } from '../lib/http.js';
import { timingSafeEqual } from 'node:crypto';
import { produitsRouter } from '../console/assistance.js';
import { connecteurRouter } from '../console/connecteur.js';
import { cleTaches } from '../console/reglages.js';

const ORIGINES = /^https:\/\/([a-z0-9-]+\.)*ibtech\.click$|^http:\/\/localhost(:\d+)?$/;

export function publicRouter(db: Db) {
  const r = Router();
  // Tâche de nuit (planificateur externe) : rappels J-7/J-1, retards, suspensions. Clé dérivée du secret maître.
  r.post('/taches/echeances', async (req, res) => {
    const attendu = cleTaches();
    const recu = (req.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!attendu || recu.length !== attendu.length || !timingSafeEqual(Buffer.from(recu), Buffer.from(attendu))) throw new HttpError(401, 'Clé de tâche invalide');
    const org = await orgIbtech(db);
    res.json(await passerEcheances(db, org.id));
  });
  // Tickets d'assistance envoyés par les applications (serveur à serveur, clé du produit)
  r.use('/assistance', produitsRouter(db));
  // État de l'abonnement lu par les applications connectées (clé du produit)
  r.use('/connecteur', connecteurRouter(db));
  r.use(['/catalogue', '/demandes'], cors({ origin: (o, cb) => cb(null, !o || ORIGINES.test(o)), methods: ['GET', 'POST'], maxAge: 86400 }));

  r.get('/catalogue', async (_req, res) => {
    const org = await orgIbtech(db);
    await assurerCatalogue(db, org.id);
    res.set('Cache-Control', 'public, max-age=300').json(await cataloguePublic(db, org.id));
  });
  r.get('/catalogue/:code', async (req, res) => {
    const org = await orgIbtech(db);
    await assurerCatalogue(db, org.id);
    const [p] = await cataloguePublic(db, org.id, String(req.params.code));
    if (!p) throw new HttpError(404, 'Produit inconnu');
    res.set('Cache-Control', 'public, max-age=300').json(p);
  });

  r.post('/demandes', rateLimit({ windowMs: 3_600_000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false }), async (req, res) => {
    const b = z.object({
      type: z.enum(['DEMO', 'LICENCE', 'SUR_MESURE', 'CONTACT', 'ESSAI']),
      produit: z.string().max(40).optional(),
      nom: z.string().trim().min(2).max(160),
      organisation: z.string().trim().max(160).optional(),
      telephone: z.string().trim().min(8).max(32),
      email: z.email().max(255).optional(),
      ville: z.string().trim().max(120).optional(),
      message: z.string().trim().max(4000).optional(),
      site: z.string().max(0).optional(), // champ piège : rempli par les robots
    }).parse(req.body);
    const org = await orgIbtech(db);
    await assurerCatalogue(db, org.id);
    const [p] = b.produit ? await db.select({ id: tProduit.id }).from(tProduit).where(and(eq(tProduit.organisationId, org.id), eq(tProduit.code, b.produit))) : [];
    const numero = await nextNumber(db, org.id, 'Demande.numero', 'DEM');
    await db.insert(tDemande).values({ organisationId: org.id, createdBy: 'vitrine', numero, type: b.type, produitId: p?.id ?? null, nom: b.nom, organisation: b.organisation ?? null, telephone: b.telephone, email: b.email ?? null, ville: b.ville ?? null, message: b.message ?? null, statut: 'NOUVELLE' });
    res.status(201).json({ numero });
  });

  /** Essai gratuit : vérification de l'adresse demandée (nom.<produit>.ibtech.click). */
  r.get('/essais/adresse', rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false }), async (req, res) => {
    const q = z.object({ produit: z.string().trim().max(40), slug: z.string().trim().toLowerCase().max(63) }).parse(req.query);
    res.json(await adresseLibre(db, q.produit, q.slug));
  });

  /** Essai gratuit : demande déposée sans compte, examinée par l'équipe IBTech avant toute création. */
  r.post('/essais', rateLimit({ windowMs: 3_600_000, limit: process.env.NODE_ENV === 'test' ? 1000 : 5, standardHeaders: 'draft-8', legacyHeaders: false }), async (req, res) => {
    const b = z.object({
      produit: z.string().trim().max(40),
      formule: z.enum(['ESSENTIEL', 'PRO', 'ENTREPRISE']).default('PRO'),
      etablissement: z.string().trim().min(2).max(160),
      slug: z.string().trim().toLowerCase().max(63),
      typeStructure: z.string().trim().max(40).nullish(),
      ville: z.string().trim().max(120).nullish(),
      nom: z.string().trim().min(2).max(160),
      email: z.email().max(255),
      telephone: z.string().trim().min(8).max(32),
      message: z.string().trim().max(2000).nullish(),
      conditions: z.literal(true, { error: 'Acceptez les conditions d\'utilisation' }),
      site: z.string().max(0).optional(), // champ piège : rempli par les robots
    }).parse(req.body);
    const { conditions: _c, site: _s, ...d } = b;
    res.status(201).json(await deposerDemande(db, { ...d, ip: req.ip ?? null }));
  });

  r.post('/paiements/notchpay', async (req, res) => {
    const f = fournisseurPaiement();
    if (!f || !req.rawBody || !f.signatureValide(req.rawBody, req.headers)) return res.status(401).json({ error: 'Signature invalide' });
    const d = ((req.body as { data?: Record<string, unknown> }).data ?? {});
    const p = await paiementDepuisNotification(db, [d.reference, d.merchant_reference, d.trxref, d.id].map((x) => (typeof x === 'string' ? x : '')));
    if (!p) { logger.warn('Notification de paiement sans paiement correspondant'); return res.json({ ok: true }); }
    res.json({ ok: true, ...(await verifierPaiement(db, p.organisationId, p.id)) });
  });

  return r;
}
