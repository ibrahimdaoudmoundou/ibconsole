/**
 * Règles métier IBTech Console appliquées par le CRUD générique (fichier conservé par le générateur).
 * Le cycle de vie (statut, fin de période, paiements) passe par les actions dédiées, jamais par une simple modification.
 */
import type { Request } from 'express';
import { eq } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { tAbonnement, tClient, tCommunication, tFacture, tPaiement } from '../db/schema.js';
import { HttpError } from '../lib/http.js';

export interface GuardContext {
  db: Db;
  req: Request;
  op: 'create' | 'update' | 'delete';
  /** Identifiant de l'enregistrement (update, delete). */
  id?: string;
  /** Données validées (create, update). */
  data?: Record<string, unknown>;
}

export type EntityGuard = (ctx: GuardContext) => Promise<void>;

function memeValeur(a: unknown, b: unknown) {
  const vide = (x: unknown) => x === null || x === undefined || x === '';
  if (vide(a) && vide(b)) return true;
  if (typeof a !== 'boolean' && typeof b !== 'boolean' && a !== '' && b !== '' && !Number.isNaN(Number(a)) && !Number.isNaN(Number(b))) return Number(a) === Number(b);
  const quand = (x: unknown) => (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}[ T]/.test(x) ? Date.parse(x.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00')) : NaN);
  const da = quand(a), db_ = quand(b);
  if (!Number.isNaN(da) && !Number.isNaN(db_)) return da === db_;
  return String(a ?? '') === String(b ?? '');
}
const change = (data: Record<string, unknown> | undefined, actuel: Record<string, unknown>, champs: string[]) =>
  Object.entries(data ?? {}).some(([k, v]) => champs.includes(k) && !memeValeur(v, actuel[k]));

export const entityGuards: Record<string, EntityGuard> = {
  /** Le titulaire (compte IBKeys) donne accès à l'espace client : il se rattache par l'action dédiée (vérifiée dans IBKeys). */
  Client: async ({ db, op, id, data }) => {
    if (op === 'create') { if (data!.proprietaireId) throw new HttpError(400, 'Le titulaire se rattache depuis la fiche client (« Rattacher un compte IBKeys »)'); return; }
    if (op !== 'update') return;
    const [c] = await db.select().from(tClient).where(eq(tClient.id, id!));
    if (c && change(data, c as never, ['proprietaireId'])) throw new HttpError(409, 'Le titulaire se rattache depuis la fiche client');
  },
  /**
   * Création directe = rattachement d'une structure déjà présente dans le produit (puis « Synchroniser »).
   * Statut, période, produit et identifiant suivent les actions (essai, paiement, prolonger, suspendre…).
   */
  Abonnement: async ({ db, op, id, data }) => {
    if (op === 'delete') throw new HttpError(409, 'Un abonnement se résilie, il ne se supprime pas');
    if (op === 'create') return;
    const [a] = await db.select().from(tAbonnement).where(eq(tAbonnement.id, id!));
    if (a && change(data, a as never, ['statut', 'fin', 'debut', 'produitId', 'slug', 'clientId', 'formuleId', 'synchroLe', 'synchroErreur'])) throw new HttpError(409, 'Statut, période et formule se changent par les actions de l’abonnement');
  },
  Facture: async ({ db, op, id, data }) => {
    if (op === 'create') { Object.assign(data!, { statut: 'EMISE', payeeLe: null }); return; }
    const [f] = await db.select().from(tFacture).where(eq(tFacture.id, id!));
    if (!f) return;
    if (op === 'delete') throw new HttpError(409, 'Une facture s’annule, elle ne se supprime pas');
    if (change(data, f as never, ['payeeLe', 'numero'])) throw new HttpError(409, 'Le paiement d’une facture s’enregistre par « Encaisser »');
    if (change(data, f as never, ['statut'])) {
      if (!(f.statut === 'EMISE' && data!.statut === 'ANNULEE')) throw new HttpError(409, 'Seule une facture émise peut être annulée');
    }
    if (f.statut !== 'EMISE' && change(data, f as never, ['montant', 'clientId', 'abonnementId', 'periodeMois'])) throw new HttpError(409, 'Facture payée ou annulée : elle ne se modifie plus');
  },
  /** Un paiement saisi ici reste « en attente » : l'encaissement passe par la facture (« Encaisser »). */
  Paiement: async ({ db, op, id, data }) => {
    if (op === 'create') { Object.assign(data!, { statut: 'EN_ATTENTE' }); return; }
    const [p] = await db.select().from(tPaiement).where(eq(tPaiement.id, id!));
    if (!p) return;
    if (op === 'delete' || change(data, p as never, ['statut', 'montant', 'factureId', 'referenceExterne'])) throw new HttpError(409, 'Un paiement ne se modifie pas : encaissez depuis la facture');
  },
  Communication: async ({ db, op, id, data }) => {
    if (op === 'create') { Object.assign(data!, { statut: 'BROUILLON', envoyeLe: null, destinataires: null }); return; }
    const [m] = await db.select().from(tCommunication).where(eq(tCommunication.id, id!));
    if (m && m.statut !== 'BROUILLON' && (op === 'delete' || change(data, m as never, ['objet', 'corps', 'canal', 'cible', 'clientId', 'produitId', 'statut']))) throw new HttpError(409, 'Message envoyé : il fait partie de l’historique');
  },
};
