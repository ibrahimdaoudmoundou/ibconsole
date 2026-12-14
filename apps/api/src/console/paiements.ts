/**
 * Paiement d'une facture par Mobile Money (NotchPay aujourd'hui, IBPaid demain) : demande au téléphone du client,
 * puis vérification chez l'opérateur (seule source de vérité) avant de confirmer.
 */
import { and, eq, inArray } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { tFacture, tPaiement } from '../db/schema.js';
import { HttpError } from '../lib/http.js';
import { nextNumber } from '../lib/numbering.js';
import { fournisseurPaiement, type MethodeMobile } from '../payments/index.js';
import { confirmerPaiement } from './service.js';
import { numeroWhatsApp } from './messages.js';

export async function payerFacture(db: Db, orgId: string, factureId: string, d: { methode: MethodeMobile; telephone: string; auteur: string; client: { nom: string; email?: string | null } }) {
  const f0 = fournisseurPaiement();
  if (!f0) throw new HttpError(503, 'Paiement Mobile Money pas encore disponible : réglez par virement ou en espèces auprès d’IBTech');
  const tel = numeroWhatsApp(d.telephone);
  if (!tel || !/^2376\d{8}$/.test(tel)) throw new HttpError(400, 'Numéro MTN ou Orange camerounais attendu (6XX XX XX XX)');
  const [f] = await db.select().from(tFacture).where(and(eq(tFacture.organisationId, orgId), eq(tFacture.id, factureId)));
  if (!f) throw new HttpError(404, 'Facture introuvable');
  if (f.statut !== 'EMISE') throw new HttpError(409, f.statut === 'PAYEE' ? 'Facture déjà payée' : 'Facture annulée');
  const [enCours] = await db.select({ id: tPaiement.id }).from(tPaiement).where(and(eq(tPaiement.factureId, f.id), eq(tPaiement.statut, 'EN_ATTENTE')));
  if (enCours) await db.update(tPaiement).set({ statut: 'ANNULE' }).where(eq(tPaiement.id, enCours.id));
  const numero = await nextNumber(db, orgId, 'Paiement.numero', 'PAY');
  const [p] = await db.insert(tPaiement).values({ organisationId: orgId, createdBy: d.auteur, numero, factureId: f.id, montant: f.montant, methode: d.methode, telephone: `+${tel}`, reference: `${numero}-${Date.now().toString(36)}`, statut: 'EN_ATTENTE', date: new Date().toISOString(), auteur: d.auteur }).returning();
  try {
    const r = await f0.demander({ montant: f.montant, telephone: `+${tel}`, methode: d.methode, reference: p!.reference!, description: `IBTech ${f.numero}`, client: d.client });
    await db.update(tPaiement).set({ referenceExterne: r.referenceExterne }).where(eq(tPaiement.id, p!.id));
  } catch (e) {
    await db.update(tPaiement).set({ statut: 'ECHOUE' }).where(eq(tPaiement.id, p!.id));
    throw new HttpError(502, `Demande de paiement refusée par l'opérateur (${e instanceof Error ? e.message : e})`);
  }
  return { paiementId: p!.id, numero };
}

/** Relit le statut chez l'opérateur et confirme si réussi (appelé par l'écran du client et par la notification). */
export async function verifierPaiement(db: Db, orgId: string, paiementId: string) {
  const [p] = await db.select().from(tPaiement).where(and(eq(tPaiement.organisationId, orgId), eq(tPaiement.id, paiementId)));
  if (!p) throw new HttpError(404, 'Paiement introuvable');
  if (p.statut !== 'EN_ATTENTE' || !p.referenceExterne) return { statut: p.statut };
  const f = fournisseurPaiement();
  if (!f) return { statut: p.statut };
  const e = await f.statut(p.referenceExterne);
  if (e.statut === 'REUSSI') { await confirmerPaiement(db, orgId, p.id, e.montant); return { statut: 'REUSSI' }; }
  if (e.statut === 'ECHOUE' || e.statut === 'ANNULE') { await db.update(tPaiement).set({ statut: e.statut }).where(eq(tPaiement.id, p.id)); return { statut: e.statut, motif: e.motif }; }
  return { statut: 'EN_ATTENTE' };
}

export async function paiementDepuisNotification(db: Db, ids: string[]) {
  const refs = ids.filter(Boolean);
  if (!refs.length) return null;
  const [p] = await db.select().from(tPaiement).where(inArray(tPaiement.reference, refs));
  if (p) return p;
  const [q] = await db.select().from(tPaiement).where(inArray(tPaiement.referenceExterne, refs));
  return q ?? null;
}
