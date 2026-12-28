/**
 * Envoi des communications : e-mail par Resend (si RESEND_API_KEY), WhatsApp par liens « cliquer pour discuter »
 * (wa.me, ouverts par l'agent IBTech : aucune passerelle non officielle). Remplaçable dans les tests.
 */
import { reglages } from './reglages.js';

export interface Destinataire { nom?: string | null; email?: string | null; telephone?: string | null }
/** pieces : pièces jointes (e-mail seulement), par exemple la facture PDF. */
export interface PieceJointe { nom: string; contenu: Buffer }
export interface Envoi { canal: 'EMAIL' | 'WHATSAPP' | 'SMS'; destinataires: Destinataire[]; objet: string; corps: string; pieces?: PieceJointe[] }
export interface Resultat { envoyes: number; echecs: number; liens: { nom: string; lien: string }[] }

/** Numéro camerounais au format international sans « + » (6XXXXXXXX → 2376XXXXXXXX). */
export function numeroWhatsApp(tel?: string | null) {
  const c = (tel ?? '').replace(/[^\d]/g, '');
  if (/^6\d{8}$/.test(c)) return `237${c}`;
  if (/^2376\d{8}$/.test(c)) return c;
  if (/^\d{10,15}$/.test(c)) return c;
  return null;
}

const echapper = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const html = (objet: string, corps: string) => `<!doctype html><html lang="fr"><body style="margin:0;background:#f3f1ec;font-family:Arial,sans-serif;color:#1d2433">
<div style="max-width:560px;margin:0 auto;padding:24px"><p style="font-weight:bold;font-size:18px;margin:0 0 16px">IBTech</p>
<div style="background:#fff;border-radius:12px;padding:24px;line-height:1.55"><h1 style="font-size:18px;margin:0 0 12px">${echapper(objet)}</h1>
${corps.split(/\n{2,}/).map((p) => `<p style="margin:0 0 12px">${echapper(p).replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1f5fbf">$1</a>')}</p>`).join('')}</div>
<p style="font-size:12px;color:#6b7280;margin-top:16px">IBTech · ibtech.click</p></div></body></html>`;

async function emailResend(dest: Destinataire, objet: string, corps: string, pieces: PieceJointe[] = []) {
  if (!reglages.RESEND_API_KEY || !dest.email) return false;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${reglages.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: reglages.EMAIL_EXPEDITEUR, to: [dest.email], reply_to: reglages.EMAIL_EQUIPE, subject: objet, text: corps, html: html(objet, corps), ...(pieces.length ? { attachments: pieces.map((x) => ({ filename: x.nom, content: x.contenu.toString('base64') })) } : {}) }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  return !!r?.ok;
}

export type Expediteur = (e: Envoi) => Promise<Resultat>;
const defaut: Expediteur = async (e) => {
  if (e.canal === 'EMAIL') {
    let envoyes = 0, echecs = 0;
    for (const d of e.destinataires) (await emailResend(d, e.objet, e.corps, e.pieces)) ? envoyes++ : echecs++;
    return { envoyes, echecs, liens: [] };
  }
  const texte = `*${e.objet}*\n\n${e.corps}`;
  const liens = e.destinataires.flatMap((d) => { const n = numeroWhatsApp(d.telephone); return n ? [{ nom: d.nom ?? n, lien: `https://wa.me/${n}?text=${encodeURIComponent(texte)}` }] : []; });
  return { envoyes: 0, echecs: e.destinataires.length - liens.length, liens };
};
let expediteur: Expediteur = defaut;
export const envoyerMessage = (e: Envoi) => expediteur(e);
export const definirExpediteur = (x: Expediteur) => (expediteur = x);
