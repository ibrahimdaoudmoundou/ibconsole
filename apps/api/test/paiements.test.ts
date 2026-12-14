import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { notchPay, statutNotchPay } from '../src/payments/notchpay.js';
import { operateurProbable, telephoneCameroun } from '../src/payments/index.js';

function faux(reponses: Array<{ status?: number; body: unknown }>) {
  const appels: Array<{ url: string; init: RequestInit }> = [];
  const impl = (async (url: string, init: RequestInit = {}) => {
    appels.push({ url, init });
    const r = reponses.shift()!;
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200, headers: { 'Content-Type': 'application/json' } });
  }) as unknown as typeof fetch;
  return { impl, appels };
}

describe('NotchPay', () => {
  it('crée le paiement puis envoie la demande au téléphone (canal MTN)', async () => {
    const { impl, appels } = faux([{ status: 201, body: { transaction: { reference: 'trx.abc' } } }, { status: 202, body: { status: 'Accepted' } }]);
    const np = notchPay({ clePublique: 'pk_test_x', fetchImpl: impl });
    const r = await np.demander({ montant: 25000, telephone: '+237670000000', methode: 'MTN_MOMO', reference: 'pay-1', description: 'Inscription', client: { nom: 'Awa' } });
    expect(r).toEqual({ referenceExterne: 'trx.abc', statut: 'EN_ATTENTE' });
    expect(appels[0]!.url).toBe('https://api.notchpay.co/payments');
    expect(JSON.parse(String(appels[0]!.init.body))).toMatchObject({ amount: 25000, currency: 'XAF', reference: 'pay-1' });
    expect((appels[0]!.init.headers as Record<string, string>).Authorization).toBe('pk_test_x');
    expect(appels[1]!.url).toBe('https://api.notchpay.co/payments/trx.abc');
    expect(JSON.parse(String(appels[1]!.init.body))).toEqual({ channel: 'cm.mtn', data: { phone: '+237670000000' } });
  });

  it('remonte les erreurs du fournisseur', async () => {
    const { impl } = faux([{ status: 422, body: { message: 'Invalid phone' } }]);
    const np = notchPay({ clePublique: 'pk_test_x', fetchImpl: impl });
    await expect(np.demander({ montant: 100, telephone: '+237690000000', methode: 'ORANGE_MONEY', reference: 'p', description: 'x', client: { nom: 'A' } })).rejects.toThrow('Invalid phone');
  });

  it('lit le statut et le montant confirmés', async () => {
    const { impl } = faux([{ body: { transaction: { status: 'complete', amount: 25000 } } }]);
    expect(await notchPay({ clePublique: 'k', fetchImpl: impl }).statut('trx.abc')).toEqual({ statut: 'REUSSI', montant: 25000, motif: undefined });
    expect(['complete', 'failed', 'expired', 'canceled', 'pending', undefined].map((s) => statutNotchPay(s))).toEqual(['REUSSI', 'ECHOUE', 'ECHOUE', 'ANNULE', 'EN_ATTENTE', 'EN_ATTENTE']);
  });

  it('vérifie la signature HMAC-SHA256 des notifications', () => {
    const np = notchPay({ clePublique: 'k', secretWebhook: 'hsk_test_secret' });
    const corps = Buffer.from('{"type":"payment.complete","data":{"reference":"trx.abc"}}');
    const sig = crypto.createHmac('sha256', 'hsk_test_secret').update(corps).digest('hex');
    expect(np.signatureValide(corps, { 'x-notch-signature': sig })).toBe(true);
    expect(np.signatureValide(Buffer.from(corps.toString() + ' '), { 'x-notch-signature': sig })).toBe(false);
    expect(np.signatureValide(corps, {})).toBe(false);
    expect(notchPay({ clePublique: 'k' }).signatureValide(corps, { 'x-notch-signature': sig })).toBe(false); // sans secret : refus
  });
});

describe('numéros camerounais', () => {
  it('normalise et reconnaît l’opérateur', () => {
    expect(telephoneCameroun('677 00 11 22')).toBe('+237677001122');
    expect(telephoneCameroun('00237 699-88-77-66')).toBe('+237699887766');
    expect(telephoneCameroun('12345')).toBeNull();
    expect(operateurProbable('677001122')).toBe('MTN_MOMO');
    expect(operateurProbable('+237 699 887 766')).toBe('ORANGE_MONEY');
    expect(operateurProbable('+237 655 000 000')).toBe('ORANGE_MONEY');
    expect(operateurProbable('+237 650 000 000')).toBe('MTN_MOMO');
  });
});
