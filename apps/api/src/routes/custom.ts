/**
 * IBTech Console — espace IBTech (structure « ibtech »), monté sous /api/cs :
 *   GET  /cs/tableau                                   revenus, abonnements par statut, essais, échéances, demandes
 *   POST /cs/echeances                                 passage des échéances (statuts, rappels, suspension)
 *   POST /cs/catalogue/initialiser                     ajoute les produits et formules manquants
 *   GET  /cs/clients/:id                               fiche client (abonnements, factures, communications)
 *   POST /cs/clients/:id/titulaire                     rattache un compte IBKeys (par e-mail) comme titulaire
 *   POST /cs/abonnements                               nouvel abonnement (crée l'établissement dans le produit)
 *   POST /cs/abonnements/:id/{prolonger|suspendre|reactiver|resilier|formule|synchroniser|facturer}
 *   POST /cs/factures/:id/encaisser                    paiement reçu hors ligne (espèces, virement…)
 *   GET  /cs/factures/:id/pdf
 *   POST /cs/demandes/:id/convertir                    demande → client
 *   POST /cs/licences/:id/cle                          clé de licence
 *   POST /cs/communications/:id/envoyer                envoi (e-mail Resend, liens WhatsApp)
 *   /cs/identites/…                                    vue et actions IBKeys (voir identites-routes.ts)
 */
import { randomBytes } from 'node:crypto';
import { Router, type Request } from 'express';
import { and, asc, eq, gte, inArray, lte, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { listerDemandes, refuserDemande, validerDemande } from '../console/essais.js';
import type { Db } from '../db/client.js';
import { journal } from '../db/core.js';
import { tAbonnement, tClient, tCommunication, tDemande, tFacture, tFormule, tLicence, tPaiement, tProduit, tTicket } from '../db/schema.js';
import { HttpError } from '../lib/http.js';
import { profilSchema } from '../lib/profil.js';
import { nextNumber } from '../lib/numbering.js';
import { canWrite } from '../tenancy/tenant.js';
import { ajouterJours, ajouterMois, jourDouala } from '../console/dates.js';
import { envoyerMessage } from '../console/messages.js';
import { ErreurProduit, produits } from '../console/produits.js';
import { assurerCatalogue, confirmerPaiement, contexteAbonnement, facturerRenouvellement, ficheClient, passerEcheances, synchroniser } from '../console/service.js';
import { facturePdf } from '../console/facture-pdf.js';
import { exigerIbkeys } from '../console/identites.js';
import { cleProduit, reglages } from '../console/reglages.js';
import { identitesRouter } from '../console/identites-routes.js';
import { equipeRouter } from '../console/assistance.js';

const exiger = (req: Request, roles: string[]) => { if (!canWrite(req.org!.role, roles)) throw new HttpError(403, 'Action non autorisée pour votre rôle'); };
const VENTES = ['DIRECTION', 'COMMERCIAL'];
const CAISSE = ['DIRECTION', 'COMPTABLE'];
const uuid = (v: unknown) => z.uuid().parse(v);

export function customRouter(db: Db) {
  const r = Router();
  r.use('/cs/identites', identitesRouter(db));
  r.use(equipeRouter(db));

  // Essais gratuits : validation par l'équipe IBTech (aucune création avant)
  r.get('/cs/essais', async (req, res) => {
    exiger(req, VENTES);
    const statut = z.enum(['EN_ATTENTE', 'VALIDEE', 'REFUSEE']).optional().parse(req.query.statut || undefined);
    res.json(await listerDemandes(db, req.org!.id, statut));
  });
  r.post('/cs/essais/:id/valider', async (req, res) => {
    exiger(req, VENTES);
    res.json(await validerDemande(db, req.org!.id, uuid(req.params.id), { id: req.user!.id, nom: req.user!.name || req.user!.email || 'IBTech' }));
  });
  r.post('/cs/essais/:id/refuser', async (req, res) => {
    exiger(req, VENTES);
    const { motif } = z.object({ motif: z.string().trim().min(3).max(1000) }).parse(req.body);
    res.json(await refuserDemande(db, req.org!.id, uuid(req.params.id), motif, { id: req.user!.id, nom: req.user!.name || req.user!.email || 'IBTech' }));
  });

  r.get('/cs/tableau', async (req, res) => {
    const orgId = req.org!.id;
    const jour = jourDouala();
    const abs = await db.select({ statut: tAbonnement.statut, fin: tAbonnement.fin, cycle: tAbonnement.cycle, produit: tProduit.nom, code: tProduit.code, prixMensuel: tFormule.prixMensuel, prixAnnuel: tFormule.prixAnnuel }).from(tAbonnement).innerJoin(tProduit, eq(tProduit.id, tAbonnement.produitId)).innerJoin(tFormule, eq(tFormule.id, tAbonnement.formuleId)).where(eq(tAbonnement.organisationId, orgId));
    const payants = abs.filter((a) => a.statut === 'ACTIF' || a.statut === 'EN_RETARD');
    const mrr = payants.reduce((s, a) => s + (a.cycle === 'ANNUEL' ? Math.round(a.prixAnnuel / 12) : a.prixMensuel), 0);
    const parStatut = Object.fromEntries(['ESSAI', 'ACTIF', 'EN_RETARD', 'SUSPENDU', 'RESILIE'].map((s) => [s, abs.filter((a) => a.statut === s).length]));
    const produitsMap = new Map<string, { produit: string; actifs: number; essais: number; mrr: number }>();
    for (const a of abs) {
      const p = produitsMap.get(a.code) ?? { produit: a.produit, actifs: 0, essais: 0, mrr: 0 };
      if (a.statut === 'ESSAI') p.essais++;
      if (a.statut === 'ACTIF' || a.statut === 'EN_RETARD') { p.actifs++; p.mrr += a.cycle === 'ANNUEL' ? Math.round(a.prixAnnuel / 12) : a.prixMensuel; }
      produitsMap.set(a.code, p);
    }
    const debutMois = `${jour.slice(0, 7)}-01`;
    const encaisse = (await db.select({ encaisse: sql<number>`coalesce(sum(${tPaiement.montant}), 0)::int` }).from(tPaiement).where(and(eq(tPaiement.organisationId, orgId), eq(tPaiement.statut, 'REUSSI'), gte(tPaiement.date, debutMois))))[0]!.encaisse;
    const impaye = (await db.select({ impaye: sql<number>`coalesce(sum(${tFacture.montant}), 0)::int` }).from(tFacture).where(and(eq(tFacture.organisationId, orgId), eq(tFacture.statut, 'EMISE'))))[0]!.impaye;
    const echeances = await db.select({ id: tAbonnement.id, numero: tAbonnement.numero, etablissement: tAbonnement.etablissement, statut: tAbonnement.statut, fin: tAbonnement.fin, produit: tProduit.nom, client: tClient.nom, clientId: tClient.id }).from(tAbonnement).innerJoin(tProduit, eq(tProduit.id, tAbonnement.produitId)).innerJoin(tClient, eq(tClient.id, tAbonnement.clientId))
      .where(and(eq(tAbonnement.organisationId, orgId), ne(tAbonnement.statut, 'RESILIE'), lte(tAbonnement.fin, ajouterJours(jour, 14)))).orderBy(asc(tAbonnement.fin)).limit(30);
    const demandes = await db.select({ id: tDemande.id, numero: tDemande.numero, type: tDemande.type, nom: tDemande.nom, organisation: tDemande.organisation, telephone: tDemande.telephone, createdAt: tDemande.createdAt, produit: tProduit.nom }).from(tDemande).leftJoin(tProduit, eq(tProduit.id, tDemande.produitId)).where(and(eq(tDemande.organisationId, orgId), eq(tDemande.statut, 'NOUVELLE'))).orderBy(sql`${tDemande.createdAt} desc`).limit(20);
    const tickets = (await db.select({ tickets: sql<number>`count(*)::int` }).from(tTicket).where(and(eq(tTicket.organisationId, orgId), inArray(tTicket.statut, ['OUVERT', 'EN_COURS']))))[0]!.tickets;
    const clients = (await db.select({ clients: sql<number>`count(*)::int` }).from(tClient).where(eq(tClient.organisationId, orgId)))[0]!.clients;
    const synchro = await db.select({ id: tAbonnement.id, numero: tAbonnement.numero, etablissement: tAbonnement.etablissement, erreur: tAbonnement.synchroErreur }).from(tAbonnement).where(and(eq(tAbonnement.organisationId, orgId), sql`${tAbonnement.synchroErreur} is not null`)).limit(10);
    res.json({ jour, mrr, arr: mrr * 12, encaisseMois: encaisse, impaye, parStatut, clients, ticketsOuverts: tickets, produits: [...produitsMap.values()].sort((a, b) => b.mrr - a.mrr), echeances, demandes, synchro });
  });

  r.post('/cs/echeances', async (req, res) => {
    exiger(req, ['DIRECTION', 'COMMERCIAL', 'COMPTABLE', 'SUPPORT']);
    res.json(await passerEcheances(db, req.org!.id));
  });

  r.post('/cs/catalogue/initialiser', async (req, res) => {
    exiger(req, ['DIRECTION']);
    res.json({ ajoutes: await assurerCatalogue(db, req.org!.id) });
  });

  /**
   * Clé de liaison d'une application connectée (Direction seulement, chaque consultation est journalisée).
   * Le gérant la copie lui-même dans les variables de l'hébergeur de l'application ; elle n'est jamais mise en cache.
   */
  r.get('/cs/produits/:id/liaison', async (req, res) => {
    exiger(req, ['DIRECTION']);
    const orgId = req.org!.id;
    const [p] = await db.select().from(tProduit).where(and(eq(tProduit.organisationId, orgId), eq(tProduit.id, uuid(req.params.id))));
    if (!p) throw new HttpError(404, 'Produit introuvable');
    const cle = cleProduit(p.code);
    if (!cle) throw new HttpError(503, 'Secret maître de la console non configuré');
    await db.insert(journal).values({ organisationId: orgId, userId: req.user!.id, action: 'READ', entite: 'Produit', entiteId: p.id, details: { action: 'cle-liaison', par: req.user!.name || req.user!.email, produit: p.code } });
    res.set('Cache-Control', 'no-store');
    res.json({ produit: p.code, nom: p.nom, variables: { CONSOLE_URL: reglages.CONSOLE_PUBLIC_URL, CONSOLE_PRODUIT: p.code, CONSOLE_CLE: cle } });
  });

  r.get('/cs/clients/:id', async (req, res) => res.json(await ficheClient(db, req.org!.id, uuid(req.params.id))));

  r.post('/cs/clients/:id/titulaire', async (req, res) => {
    exiger(req, [...VENTES, 'SUPPORT']);
    const { email } = z.object({ email: z.email().toLowerCase() }).parse(req.body);
    const compte = await exigerIbkeys().compteParEmail(email);
    if (!compte) throw new HttpError(404, 'Aucun compte IBKeys avec cet e-mail : le client doit d’abord créer son compte');
    const [c] = await db.update(tClient).set({ proprietaireId: compte.id, email, updatedAt: new Date().toISOString() }).where(and(eq(tClient.organisationId, req.org!.id), eq(tClient.id, uuid(req.params.id)))).returning();
    if (!c) throw new HttpError(404, 'Client introuvable');
    res.json({ ok: true, compte: compte.identifiant });
  });

  r.post('/cs/abonnements', async (req, res) => {
    exiger(req, VENTES);
    const orgId = req.org!.id;
    const b = z.object({
      clientId: z.uuid(), formuleId: z.uuid(), etablissement: z.string().trim().min(2).max(160),
      slug: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{1,62}$/), statut: z.enum(['ESSAI', 'ACTIF']).default('ESSAI'),
      cycle: z.enum(['MENSUEL', 'ANNUEL']).default('MENSUEL'), mois: z.number().int().min(1).max(36).default(1),
      responsable: z.object({ email: z.email().toLowerCase(), nom: z.string().trim().max(160).nullish() }).nullish(),
      ville: z.string().trim().max(120).nullish(), telephone: z.string().trim().max(32).nullish(),
      profil: profilSchema.omit({ nom: true, ville: true, telephone: true }).nullish(),
      /** La structure existe déjà dans l'application (créée avant la console, ou installée sous licence) : on la rattache. */
      existante: z.boolean().default(false),
    }).parse(req.body);
    if (!b.existante && !b.responsable) throw new HttpError(400, 'E-mail du responsable requis pour créer la structure');
    const [formule] = await db.select().from(tFormule).where(and(eq(tFormule.organisationId, orgId), eq(tFormule.id, b.formuleId)));
    if (!formule) throw new HttpError(404, 'Formule introuvable');
    const [produit] = await db.select().from(tProduit).where(eq(tProduit.id, formule.produitId));
    const [client] = await db.select().from(tClient).where(and(eq(tClient.organisationId, orgId), eq(tClient.id, b.clientId)));
    if (!client) throw new HttpError(404, 'Client introuvable');
    const [pris] = await db.select({ id: tAbonnement.id }).from(tAbonnement).where(and(eq(tAbonnement.produitId, produit!.id), eq(tAbonnement.slug, b.slug)));
    if (pris) throw new HttpError(409, 'Identifiant déjà utilisé pour ce produit');
    const jour = jourDouala();
    const fin = b.statut === 'ESSAI' ? ajouterJours(jour, 30) : ajouterMois(jour, b.mois);
    const cible = { code: produit!.code, apiUrl: produit!.apiUrl };
    const abo = { statut: b.statut, fin, formule: formule.code, utilisateursMax: formule.utilisateursMax ?? null };
    const echec = (e: unknown) => { throw new HttpError(502, e instanceof Error ? e.message : String(e)); };
    if (!produit!.apiUrl) {
      // Application connectée : la structure existe dans l'application ; la Console tient l'abonnement, l'application le lit
    } else if (b.existante) {
      // Rattachement : la structure doit exister ; la console prend la main sur son abonnement
      await produits().resume(cible, b.slug).catch((e) => { throw new HttpError(e instanceof ErreurProduit && e.status === 404 ? 404 : 502, e instanceof ErreurProduit && e.status === 404 ? `Aucune structure « ${b.slug} » dans ${produit!.nom}` : String(e instanceof Error ? e.message : e)); });
      await produits().majAbonnement(cible, b.slug, abo).catch(echec);
      if (b.profil) await produits().majProfil(cible, b.slug, b.profil).catch(echec);
    } else {
      await produits().creerStructure(cible, { slug: b.slug, nom: b.etablissement, ville: b.ville ?? client.ville, telephone: b.telephone ?? client.telephone, responsable: { email: b.responsable!.email, nom: b.responsable!.nom ?? null }, abonnement: abo, profil: b.profil ?? null }).catch(echec);
    }
    const numero = await nextNumber(db, orgId, 'Abonnement.numero', 'ABO');
    const [ab] = await db.insert(tAbonnement).values({ organisationId: orgId, createdBy: req.user!.id, numero, clientId: client.id, produitId: produit!.id, formuleId: formule.id, etablissement: b.etablissement, slug: b.slug, statut: b.statut, cycle: b.cycle, debut: jour, fin, montant: b.cycle === 'ANNUEL' ? formule.prixAnnuel : formule.prixMensuel, synchroLe: new Date().toISOString() }).returning();
    await db.insert(journal).values({ organisationId: orgId, userId: req.user!.id, action: 'CREATE', entite: 'Abonnement', entiteId: ab!.id, details: { par: req.user!.name, produit: produit!.code, slug: b.slug, rattachement: b.existante } });
    res.status(201).json(ab);
  });

  /** Remplit l'établissement de fiches de démonstration (une seule fois) : pour les tests et les rendez-vous commerciaux. */
  r.post('/cs/abonnements/:id/demonstration', async (req, res) => {
    exiger(req, [...VENTES, 'SUPPORT']);
    const c = await contexteAbonnement(db, req.org!.id, uuid(req.params.id));
    const f = produits().demonstration;
    if (!f) throw new HttpError(501, 'Non disponible');
    res.status(201).json(await f.call(produits(), { code: c.produit.code, apiUrl: c.produit.apiUrl }, c.ab.slug).catch((e) => { throw new HttpError(e instanceof ErreurProduit ? (e.status === 409 ? 409 : 502) : 502, e instanceof Error ? e.message : String(e)); }));
  });

  /** Identité de l'établissement dans le produit : lue et réglée par la console (nom, sigle, coordonnées, logo, couleur). */
  r.get('/cs/abonnements/:id/profil', async (req, res) => {
    const c = await contexteAbonnement(db, req.org!.id, uuid(req.params.id));
    const r2 = await produits().resume({ code: c.produit.code, apiUrl: c.produit.apiUrl }, c.ab.slug).catch((e) => { throw new HttpError(502, e instanceof Error ? e.message : String(e)); });
    res.json({ slug: c.ab.slug, produit: c.produit.nom, profil: r2.profil ?? { nom: r2.nom } });
  });
  r.put('/cs/abonnements/:id/profil', async (req, res) => {
    exiger(req, [...VENTES, 'SUPPORT']);
    const orgId = req.org!.id;
    const id = uuid(req.params.id);
    const c = await contexteAbonnement(db, orgId, id);
    const p = profilSchema.parse(req.body);
    const out = await produits().majProfil({ code: c.produit.code, apiUrl: c.produit.apiUrl }, c.ab.slug, p).catch((e) => { throw new HttpError(502, e instanceof Error ? e.message : String(e)); });
    if (p.nom && p.nom !== c.ab.etablissement) await db.update(tAbonnement).set({ etablissement: p.nom, updatedAt: new Date().toISOString() }).where(eq(tAbonnement.id, id));
    await db.insert(journal).values({ organisationId: orgId, userId: req.user!.id, action: 'UPDATE', entite: 'Abonnement', entiteId: id, details: { action: 'profil', par: req.user!.name, champs: Object.keys(p) } });
    res.json(out);
  });

  r.post('/cs/abonnements/:id/:action', async (req, res) => {
    const orgId = req.org!.id;
    const action = z.enum(['prolonger', 'suspendre', 'reactiver', 'resilier', 'formule', 'synchroniser', 'facturer']).parse(req.params.action);
    const id = uuid(req.params.id);
    const c = await contexteAbonnement(db, orgId, id);
    const maj = async (set: Partial<typeof tAbonnement.$inferInsert>, details: Record<string, unknown>) => {
      await db.update(tAbonnement).set({ ...set, updatedAt: new Date().toISOString() }).where(eq(tAbonnement.id, id));
      await db.insert(journal).values({ organisationId: orgId, userId: req.user!.id, action: 'UPDATE', entite: 'Abonnement', entiteId: id, details: { action, par: req.user!.name, ...details } });
    };
    if (action === 'synchroniser') { exiger(req, [...VENTES, 'SUPPORT']); return res.json(await synchroniser(db, orgId, id)); }
    if (action === 'facturer') {
      exiger(req, [...VENTES, 'COMPTABLE']);
      const b = z.object({ cycle: z.enum(['MENSUEL', 'ANNUEL']).default(c.ab.cycle as 'MENSUEL'), formuleId: z.uuid().nullish() }).parse(req.body ?? {});
      return res.status(201).json(await facturerRenouvellement(db, orgId, id, { ...b, auteur: req.user!.id }));
    }
    exiger(req, VENTES);
    if (action === 'prolonger') {
      // Geste commercial (essai allongé, compensation) : sans facture
      const b = z.object({ jours: z.number().int().min(1).max(366), motif: z.string().trim().min(3).max(300) }).parse(req.body);
      // Un abonnement jamais payé reste un essai ; sinon il redevient actif
      const [paye] = await db.select({ id: tFacture.id }).from(tFacture).where(and(eq(tFacture.abonnementId, id), eq(tFacture.statut, 'PAYEE'))).limit(1);
      const statut = c.ab.statut === 'RESILIE' ? 'RESILIE' : paye ? 'ACTIF' : 'ESSAI';
      await maj({ fin: ajouterJours(c.ab.fin < jourDouala() ? jourDouala() : c.ab.fin, b.jours), statut }, b);
    } else if (action === 'suspendre') {
      const b = z.object({ motif: z.string().trim().min(3).max(300) }).parse(req.body);
      if (c.ab.statut === 'RESILIE') throw new HttpError(409, 'Abonnement résilié');
      await maj({ statut: 'SUSPENDU' }, b);
    } else if (action === 'reactiver') {
      if (c.ab.statut !== 'SUSPENDU') throw new HttpError(409, 'Seul un abonnement suspendu se réactive');
      if (c.ab.fin < jourDouala()) throw new HttpError(409, 'Période échue : prolongez ou encaissez un renouvellement');
      await maj({ statut: 'ACTIF' }, {});
    } else if (action === 'resilier') {
      const b = z.object({ motif: z.string().trim().min(3).max(300) }).parse(req.body);
      await maj({ statut: 'RESILIE' }, b);
    } else if (action === 'formule') {
      const b = z.object({ formuleId: z.uuid() }).parse(req.body);
      const [f] = await db.select().from(tFormule).where(and(eq(tFormule.id, b.formuleId), eq(tFormule.produitId, c.produit.id)));
      if (!f) throw new HttpError(400, 'Formule d’un autre produit');
      await maj({ formuleId: f.id }, { formule: f.code });
    }
    const s = await synchroniser(db, orgId, id);
    res.json({ ...(await contexteAbonnement(db, orgId, id)).ab, synchronise: s.ok, erreurSynchro: s.ok ? null : s.erreur });
  });

  r.post('/cs/factures/:id/encaisser', async (req, res) => {
    exiger(req, CAISSE);
    const orgId = req.org!.id;
    const b = z.object({ methode: z.enum(['ESPECES', 'VIREMENT', 'MTN_MOMO', 'ORANGE_MONEY', 'CARTE']), montant: z.number().int().positive(), reference: z.string().trim().max(120).nullish() }).parse(req.body);
    const [f] = await db.select().from(tFacture).where(and(eq(tFacture.organisationId, orgId), eq(tFacture.id, uuid(req.params.id))));
    if (!f) throw new HttpError(404, 'Facture introuvable');
    if (f.statut !== 'EMISE') throw new HttpError(409, 'Facture déjà payée ou annulée');
    const numero = await nextNumber(db, orgId, 'Paiement.numero', 'PAY');
    const [p] = await db.insert(tPaiement).values({ organisationId: orgId, createdBy: req.user!.id, numero, factureId: f.id, montant: b.montant, methode: b.methode, reference: b.reference ?? null, statut: 'EN_ATTENTE', date: new Date().toISOString(), auteur: req.user!.name || req.user!.email }).returning();
    await confirmerPaiement(db, orgId, p!.id);
    const [apres] = await db.select().from(tFacture).where(eq(tFacture.id, f.id));
    res.status(201).json({ paiement: numero, facture: apres });
  });

  r.get('/cs/factures/:id/pdf', async (req, res) => {
    const [f] = await db.select({ numero: tFacture.numero }).from(tFacture).where(and(eq(tFacture.organisationId, req.org!.id), eq(tFacture.id, uuid(req.params.id))));
    if (!f) throw new HttpError(404, 'Facture introuvable');
    res.set('Content-Type', 'application/pdf').set('Content-Disposition', `inline; filename="${f.numero}.pdf"`).send(await facturePdf(db, req.org!.id, uuid(req.params.id)));
  });

  r.post('/cs/demandes/:id/convertir', async (req, res) => {
    exiger(req, VENTES);
    const orgId = req.org!.id;
    const [d] = await db.select().from(tDemande).where(and(eq(tDemande.organisationId, orgId), eq(tDemande.id, uuid(req.params.id))));
    if (!d) throw new HttpError(404, 'Demande introuvable');
    if (d.clientId) return res.json({ clientId: d.clientId });
    const [c] = await db.insert(tClient).values({ organisationId: orgId, createdBy: req.user!.id, nom: d.organisation || d.nom, contact: d.nom, telephone: d.telephone, email: d.email, ville: d.ville, source: d.type === 'ESSAI' ? 'ESSAI' : 'DEMO', notes: d.message }).returning();
    await db.update(tDemande).set({ clientId: c!.id, statut: d.statut === 'NOUVELLE' ? 'CONTACTEE' : d.statut, updatedAt: new Date().toISOString() }).where(eq(tDemande.id, d.id));
    res.status(201).json({ clientId: c!.id });
  });

  r.post('/cs/licences/:id/cle', async (req, res) => {
    exiger(req, VENTES);
    const [l] = await db.select().from(tLicence).where(and(eq(tLicence.organisationId, req.org!.id), eq(tLicence.id, uuid(req.params.id))));
    if (!l) throw new HttpError(404, 'Licence introuvable');
    if (l.cle) throw new HttpError(409, 'Clé déjà attribuée');
    const groupes = randomBytes(10).toString('hex').toUpperCase().match(/.{5}/g)!;
    const cle = `IBT-${groupes.join('-')}`;
    await db.update(tLicence).set({ cle, updatedAt: new Date().toISOString() }).where(eq(tLicence.id, l.id));
    res.json({ cle });
  });

  r.post('/cs/communications/:id/envoyer', async (req, res) => {
    exiger(req, ['DIRECTION', 'COMMERCIAL', 'SUPPORT']);
    const orgId = req.org!.id;
    const [m] = await db.select().from(tCommunication).where(and(eq(tCommunication.organisationId, orgId), eq(tCommunication.id, uuid(req.params.id))));
    if (!m) throw new HttpError(404, 'Message introuvable');
    if (m.statut === 'ENVOYE') throw new HttpError(409, 'Déjà envoyé');
    const jour = jourDouala();
    let clients: (typeof tClient.$inferSelect)[] = [];
    if (m.cible === 'CLIENT') {
      if (!m.clientId) throw new HttpError(400, 'Choisissez le client');
      clients = await db.select().from(tClient).where(eq(tClient.id, m.clientId));
    } else if (m.cible === 'TOUS') {
      clients = await db.select().from(tClient).where(eq(tClient.organisationId, orgId));
    } else {
      if (m.cible === 'PRODUIT' && !m.produitId) throw new HttpError(400, 'Choisissez le produit');
      const ids = await db.selectDistinct({ id: tAbonnement.clientId }).from(tAbonnement).where(and(eq(tAbonnement.organisationId, orgId), ne(tAbonnement.statut, 'RESILIE'),
        ...(m.produitId ? [eq(tAbonnement.produitId, m.produitId)] : []), ...(m.cible === 'ECHEANCES' ? [lte(tAbonnement.fin, ajouterJours(jour, 14))] : [])));
      clients = ids.length ? await db.select().from(tClient).where(inArray(tClient.id, ids.map((x) => x.id))) : [];
    }
    const dest = clients.map((c) => ({ nom: c.contact ?? c.nom, email: c.email, telephone: c.telephone }));
    if (!dest.length) throw new HttpError(400, 'Aucun destinataire');
    const r2 = await envoyerMessage({ canal: m.canal as 'EMAIL' | 'WHATSAPP' | 'SMS', destinataires: dest, objet: m.objet, corps: m.corps });
    const statut = m.canal === 'EMAIL' ? (r2.envoyes === dest.length ? 'ENVOYE' : r2.envoyes ? 'PARTIEL' : 'ECHEC') : 'ENVOYE';
    await db.update(tCommunication).set({ statut, envoyeLe: new Date().toISOString(), destinataires: m.canal === 'EMAIL' ? r2.envoyes : r2.liens.length, auteur: req.user!.name || req.user!.email, updatedAt: new Date().toISOString() }).where(eq(tCommunication.id, m.id));
    res.json({ statut, envoyes: r2.envoyes, echecs: r2.echecs, liens: r2.liens, total: dest.length });
  });

  return r;
}
