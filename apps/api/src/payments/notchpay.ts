/**
 * Fournisseur NotchPay (https://developer.notchpay.co) — MTN MoMo et Orange Money au Cameroun.
 *   1. POST /payments              → crée le paiement (notre référence)
 *   2. POST /payments/{reference}  → envoie la demande au téléphone (canal cm.mtn / cm.orange)
 *   3. GET  /payments/{reference}  → statut (complete | failed | canceled | expired | …)
 * Notifications : en-tête X-Notch-Signature = HMAC-SHA256 hexadécimal du corps brut (secret de webhook).
 * Clés de test : pk_test_… ; numéros de test +237670000000 (succès), …001 (fonds insuffisants).
 */
import crypto from 'node:crypto';
import type { DemandePaiement, EtatPaiement, FournisseurPaiement, StatutPaiement } from './index.js';

const API = 'https://api.notchpay.co';

interface Options {
  clePublique: string;
  secretWebhook?: string;
  /** Pour les tests : remplace fetch. */
  fetchImpl?: typeof fetch;
}

export function statutNotchPay(s: string | undefined): StatutPaiement {
  switch (s) {
    case 'complete':
      return 'REUSSI';
    case 'failed':
    case 'expired':
    case 'rejected':
      return 'ECHOUE';
    case 'canceled':
    case 'cancelled':
      return 'ANNULE';
    default:
      return 'EN_ATTENTE';
  }
}

export function notchPay({ clePublique, secretWebhook, fetchImpl = fetch }: Options): FournisseurPaiement {
  async function appel<T>(chemin: string, init: RequestInit = {}): Promise<T> {
    const res = await fetchImpl(`${API}${chemin}`, {
      ...init,
      headers: { Authorization: clePublique, Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
      signal: AbortSignal.timeout(20_000),
    });
    const corps = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) throw new Error(`NotchPay ${res.status} : ${String(corps.message ?? 'erreur')}`);
    return corps as T;
  }

  return {
    nom: 'NotchPay',

    async demander(d: DemandePaiement) {
      const init = await appel<{ transaction?: { reference?: string }; payment?: { reference?: string } }>('/payments', {
        method: 'POST',
        body: JSON.stringify({
          amount: d.montant,
          currency: 'XAF',
          reference: d.reference,
          description: d.description.slice(0, 250),
          customer: { name: d.client.nom, email: d.client.email ?? undefined, phone: d.telephone },
        }),
      });
      const referenceExterne = init.transaction?.reference ?? init.payment?.reference;
      if (!referenceExterne) throw new Error('NotchPay : référence de paiement absente de la réponse');
      await appel(`/payments/${encodeURIComponent(referenceExterne)}`, {
        method: 'POST',
        body: JSON.stringify({ channel: d.methode === 'MTN_MOMO' ? 'cm.mtn' : 'cm.orange', data: { phone: d.telephone } }),
      });
      return { referenceExterne, statut: 'EN_ATTENTE' as const };
    },

    async statut(referenceExterne: string): Promise<EtatPaiement> {
      const r = await appel<{ transaction?: { status?: string; amount?: number; reason?: string } }>(`/payments/${encodeURIComponent(referenceExterne)}`);
      return { statut: statutNotchPay(r.transaction?.status), montant: r.transaction?.amount, motif: r.transaction?.reason };
    },

    signatureValide(corpsBrut, entetes) {
      if (!secretWebhook) return false;
      const recue = String(entetes['x-notch-signature'] ?? '');
      const attendue = crypto.createHmac('sha256', secretWebhook).update(corpsBrut).digest('hex');
      return recue.length === attendue.length && crypto.timingSafeEqual(Buffer.from(recue), Buffer.from(attendue));
    },
  };
}
