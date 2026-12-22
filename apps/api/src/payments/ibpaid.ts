/**
 * Fournisseur IBPaid (https://paid.ibtech.click) — la passerelle de paiement d'IBTech.
 * Une seule API pour MTN Mobile Money et Orange Money (en direct chez les opérateurs ou via les agrégateurs) ;
 * l'argent arrive sur les comptes marchands de la structure, jamais chez IBTech.
 *   1. POST /v1/payments          → crée le paiement et envoie la demande au téléphone (push USSD)
 *   2. GET  /v1/payments/{id}     → statut (IBPaid revérifie auprès de l'opérateur)
 * Notifications : en-tête IBPaid-Signature « t=<unix>,v1=<hex> », signature = HMAC-SHA256(secret, t + "." + corps brut),
 * refusée au-delà de 5 minutes d'écart (rejeu). Clés : sk_test_… (opérateur simulé) ou sk_live_….
 */
import crypto from 'node:crypto';
import type { DemandePaiement, EtatPaiement, FournisseurPaiement, StatutPaiement } from './index.js';

interface Options {
  cleApi: string;
  secretWebhook?: string;
  /** Adresse de l'API (par défaut https://paid.ibtech.click). */
  url?: string;
  /** Pour les tests : remplace fetch et l'horloge. */
  fetchImpl?: typeof fetch;
  maintenant?: () => number;
}

export function statutIbpaid(s: string | undefined): StatutPaiement {
  switch (s) {
    case 'succeeded':
      return 'REUSSI';
    case 'failed':
    case 'expired':
      return 'ECHOUE';
    case 'canceled':
      return 'ANNULE';
    default:
      return 'EN_ATTENTE'; // pending, processing
  }
}

interface PaiementIbpaid { id?: string; status?: string; amount?: number; failure_reason?: string | null }

export function ibpaid({ cleApi, secretWebhook, url = 'https://paid.ibtech.click', fetchImpl = fetch, maintenant = () => Date.now() }: Options): FournisseurPaiement {
  const base = url.replace(/\/$/, '');
  async function appel<T>(chemin: string, init: RequestInit & { idempotence?: string } = {}): Promise<T> {
    const { idempotence, ...reste } = init;
    const res = await fetchImpl(`${base}${chemin}`, {
      ...reste,
      headers: {
        Authorization: `Bearer ${cleApi}`,
        Accept: 'application/json',
        ...(reste.body ? { 'Content-Type': 'application/json' } : {}),
        ...(idempotence ? { 'Idempotency-Key': idempotence } : {}),
      },
      signal: AbortSignal.timeout(25_000),
    });
    const corps = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const err = corps.error as { message?: string } | string | undefined;
      const msg = typeof err === 'string' ? err : err?.message ?? (corps.message as string | undefined) ?? 'erreur';
      throw new Error(`IBPaid ${res.status} : ${msg}`);
    }
    return corps as T;
  }

  return {
    nom: 'IBPaid',

    async demander(d: DemandePaiement) {
      const p = await appel<PaiementIbpaid>('/v1/payments', {
        method: 'POST',
        idempotence: d.reference, // rejouer la même demande ne crée pas un second paiement
        body: JSON.stringify({
          amount: d.montant,
          currency: 'XAF',
          method: d.methode === 'MTN_MOMO' ? 'mtn_momo' : 'orange_money',
          phone: d.telephone.replace(/^\+/, ''),
          reference: d.reference,
          description: d.description.slice(0, 255),
          customer: { name: d.client.nom, email: d.client.email ?? undefined, phone: d.telephone },
          metadata: { reference: d.reference },
        }),
      });
      if (!p.id) throw new Error('IBPaid : identifiant de paiement absent de la réponse');
      return { referenceExterne: p.id, statut: statutIbpaid(p.status) };
    },

    async statut(referenceExterne: string): Promise<EtatPaiement> {
      const p = await appel<PaiementIbpaid>(`/v1/payments/${encodeURIComponent(referenceExterne)}`);
      return { statut: statutIbpaid(p.status), montant: p.amount, motif: p.failure_reason ?? undefined };
    },

    signatureValide(corpsBrut, entetes) {
      if (!secretWebhook) return false;
      const entete = String(entetes['ibpaid-signature'] ?? '');
      const parts = Object.fromEntries(entete.split(',').map((x) => x.trim().split('=') as [string, string]));
      const t = Number(parts.t);
      const recue = parts.v1 ?? '';
      if (!Number.isFinite(t) || Math.abs(maintenant() / 1000 - t) > 300) return false;
      const attendue = crypto.createHmac('sha256', secretWebhook).update(`${parts.t}.`).update(corpsBrut).digest('hex');
      return recue.length === attendue.length && crypto.timingSafeEqual(Buffer.from(recue), Buffer.from(attendue));
    },
  };
}

/**
 * Les routes de notification des produits lisent `data.reference` / `data.id` (format historique) :
 * on présente l'événement IBPaid (`data.object`) sous cette forme, sans toucher au corps brut signé.
 */
export function normaliserEvenementIbpaid(corps: unknown): unknown {
  const evt = (corps ?? {}) as { type?: string; data?: { object?: Record<string, unknown> } };
  const o = evt.data?.object;
  if (!o) return corps;
  const meta = (o.metadata ?? {}) as Record<string, unknown>;
  return { ...evt, data: { ...o, reference: o.reference ?? meta.reference, id: o.id, merchant_reference: meta.reference } };
}
