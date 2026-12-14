/** Facture IBTech (A4) : émetteur, client, objet, montant en chiffres et en lettres, paiements reçus. */
import PDFDocument from 'pdfkit';
import { and, eq } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { tClient, tFacture, tPaiement } from '../db/schema.js';
import { HttpError } from '../lib/http.js';
import { dateFr, fcfa } from './dates.js';

const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
const D = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
function centaines(n: number): string {
  const c = Math.floor(n / 100), r = n % 100;
  const dizaines = (x: number): string => {
    if (x <= 16) return U[x]!;
    if (x < 20) return `dix-${U[x - 10]}`;
    if (x < 70) { const d = Math.floor(x / 10), u = x % 10; return D[d]! + (u === 1 ? '-et-un' : u ? `-${U[u]}` : ''); }
    if (x < 80) return x === 71 ? 'soixante-et-onze' : `soixante-${dizaines(x - 60)}`;
    return x === 80 ? 'quatre-vingts' : `quatre-vingt-${dizaines(x - 80)}`;
  };
  const tc = c === 0 ? '' : c === 1 ? 'cent' : `${U[c]}-cent${r === 0 ? 's' : ''}`;
  return [tc, r ? dizaines(r) : ''].filter(Boolean).join('-');
}
export function enLettres(n: number): string {
  if (n === 0) return 'zéro';
  const parts: string[] = [];
  const mil = Math.floor(n / 1_000_000), mille = Math.floor((n % 1_000_000) / 1000), reste = n % 1000;
  if (mil) parts.push(`${mil === 1 ? 'un' : centaines(mil)} million${mil > 1 ? 's' : ''}`);
  if (mille) parts.push(mille === 1 ? 'mille' : `${centaines(mille).replace(/cents$/, 'cent')}-mille`);
  if (reste) parts.push(centaines(reste));
  return parts.join(' ');
}

export async function facturePdf(db: Db, orgId: string, id: string): Promise<Buffer> {
  const [f] = await db.select().from(tFacture).where(and(eq(tFacture.organisationId, orgId), eq(tFacture.id, id)));
  if (!f) throw new HttpError(404, 'Facture introuvable');
  const [c] = await db.select().from(tClient).where(eq(tClient.id, f.clientId));
  const pays = await db.select().from(tPaiement).where(and(eq(tPaiement.factureId, f.id), eq(tPaiement.statut, 'REUSSI')));
  const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: `Facture ${f.numero}`, Author: 'IBTech' } });
  const morceaux: Buffer[] = [];
  doc.on('data', (b: Buffer) => morceaux.push(b));
  const fin = new Promise<Buffer>((ok) => doc.on('end', () => ok(Buffer.concat(morceaux))));
  const encre = '#14213d', doux = '#5b6577', accent = '#1f5fbf';
  doc.fillColor(encre).font('Helvetica-Bold').fontSize(22).text('IBTech', 50, 50);
  doc.font('Helvetica').fontSize(9).fillColor(doux).text('Applications de gestion · ibtech.click · Douala, Cameroun', 50, 76);
  doc.font('Helvetica-Bold').fontSize(16).fillColor(encre).text(f.statut === 'PAYEE' ? 'FACTURE ACQUITTÉE' : 'FACTURE', 300, 50, { width: 245, align: 'right' });
  doc.font('Helvetica').fontSize(10).fillColor(doux).text(`N° ${f.numero}\nÉmise le ${dateFr(f.createdAt.slice(0, 10))}${f.echeance ? `\nÉchéance ${dateFr(f.echeance)}` : ''}`, 300, 72, { width: 245, align: 'right' });
  doc.moveTo(50, 125).lineTo(545, 125).strokeColor('#d9dee7').stroke();
  doc.font('Helvetica-Bold').fontSize(10).fillColor(doux).text('FACTURÉ À', 50, 140);
  doc.font('Helvetica-Bold').fontSize(12).fillColor(encre).text(c?.nom ?? '—', 50, 156);
  doc.font('Helvetica').fontSize(10).fillColor(doux).text([c?.contact, c?.telephone, c?.email, c?.ville, c?.niu ? `NIU ${c.niu}` : null].filter(Boolean).join('\n'), 50, 173);
  const y = 260;
  doc.rect(50, y, 495, 24).fill('#f2f4f8');
  doc.fillColor(encre).font('Helvetica-Bold').fontSize(10).text('Désignation', 60, y + 7).text('Montant', 400, y + 7, { width: 135, align: 'right' });
  doc.font('Helvetica').fontSize(11).fillColor(encre).text(f.objet, 60, y + 36, { width: 330 }).text(fcfa(f.montant), 400, y + 36, { width: 135, align: 'right' });
  const yt = Math.max(doc.y + 20, y + 80);
  doc.moveTo(300, yt).lineTo(545, yt).strokeColor('#d9dee7').stroke();
  doc.font('Helvetica-Bold').fontSize(13).text('Total à payer', 300, yt + 10).text(fcfa(f.montant), 400, yt + 10, { width: 135, align: 'right' });
  doc.font('Helvetica-Oblique').fontSize(9).fillColor(doux).text(`Arrêtée à la somme de ${enLettres(f.montant)} francs CFA.`, 50, yt + 40, { width: 495 });
  if (pays.length) {
    doc.font('Helvetica-Bold').fontSize(10).fillColor(encre).text('Paiements reçus', 50, yt + 75);
    let yp = yt + 92;
    for (const p of pays) {
      const mode = { MTN_MOMO: 'MTN Mobile Money', ORANGE_MONEY: 'Orange Money', ESPECES: 'Espèces', VIREMENT: 'Virement', CARTE: 'Carte' }[p.methode] ?? p.methode;
      doc.font('Helvetica').fontSize(10).fillColor(doux).text(`${p.numero} · ${mode} · ${p.date ? dateFr(p.date.slice(0, 10)) : ''}`, 50, yp).text(fcfa(p.montant), 400, yp, { width: 135, align: 'right' });
      yp += 16;
    }
  }
  doc.font('Helvetica').fontSize(8).fillColor(doux).text('Paiement par MTN Mobile Money, Orange Money ou virement depuis votre espace client : console.ibtech.click/compte', 50, 770, { width: 495, align: 'center' });
  doc.fillColor(accent);
  doc.end();
  return fin;
}
