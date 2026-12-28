/**
 * IBTech Console — opérations métier partagées par l'espace IBTech, l'espace client et les routes publiques :
 * structure IBTech, catalogue, essai, facturation, paiement, échéances et synchronisation vers les produits.
 */
import { and, asc, desc, eq, inArray, ne, notInArray, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { journal, organisations } from '../db/core.js';
import { tAbonnement, tClient, tCommunication, tFacture, tFormule, tPaiement, tProduit } from '../db/schema.js';
import { HttpError } from '../lib/http.js';
import { nextNumber } from '../lib/numbering.js';
import { CATALOGUE_DEFAUT } from './catalogue-defaut.js';
import { statutCalcule, prolonger, type Statut } from './cycle.js';
import { ajouterJours, dateFr, ecartJours, fcfa, jourDouala } from './dates.js';
import { envoyerMessage, type PieceJointe } from './messages.js';
import { facturePdf } from './facture-pdf.js';
import { ErreurProduit, produits } from './produits.js';
import { reglages } from './reglages.js';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type Exec = Db | Tx;

/** Structure IBTech de la console (créée au besoin : les routes publiques en ont besoin avant tout membre). */
export async function orgIbtech(db: Exec) {
  const [o] = await db.select().from(organisations).where(eq(organisations.slug, reglages.CONSOLE_ORG));
  if (o) return o;
  const [c] = await db.insert(organisations).values({ slug: reglages.CONSOLE_ORG, nom: 'IBTech', ville: 'Douala' }).onConflictDoNothing().returning();
  return c ?? (await db.select().from(organisations).where(eq(organisations.slug, reglages.CONSOLE_ORG)))[0]!;
}

/** Catalogue initial (11 produits, 3 formules chacun) : ajoute ce qui manque, ne modifie jamais l'existant. */
export async function assurerCatalogue(db: Exec, orgId: string) {
  let ajoutes = 0;
  for (const p of CATALOGUE_DEFAUT) {
    let [prod] = await db.select().from(tProduit).where(and(eq(tProduit.organisationId, orgId), eq(tProduit.code, p.code)));
    if (!prod) {
      [prod] = await db.insert(tProduit).values({ organisationId: orgId, createdBy: 'console', code: p.code, nom: p.nom, secteur: p.secteur, accroche: p.accroche, adresse: p.adresse, apiUrl: p.apiUrl, statut: (p as { statut?: string }).statut ?? 'EN_LIGNE', multiStructure: (p as { multiStructure?: boolean }).multiStructure ?? true, prixLicence: p.prixLicence, maintenanceAnnuelle: p.maintenanceAnnuelle, ordre: p.ordre }).returning();
      ajoutes++;
    }
    for (const f of p.formules) {
      await db.insert(tFormule).values({ organisationId: orgId, createdBy: 'console', produitId: prod!.id, code: f.code, nom: f.nom, prixMensuel: f.prixMensuel, prixAnnuel: f.prixAnnuel, utilisateursMax: f.utilisateursMax, actif: true }).onConflictDoNothing();
    }
  }
  return ajoutes;
}

export async function produitParCode(db: Exec, orgId: string, code: string) {
  const [p] = await db.select().from(tProduit).where(and(eq(tProduit.organisationId, orgId), eq(tProduit.code, code)));
  if (!p) throw new HttpError(404, 'Produit inconnu');
  return p;
}

/** Catalogue public d'un produit (formules proposées, licence). */
export async function cataloguePublic(db: Exec, orgId: string, code?: string) {
  const ps = await db.select().from(tProduit).where(and(eq(tProduit.organisationId, orgId), notInArray(tProduit.statut, ['RETIRE', 'PRIVE']), ...(code ? [eq(tProduit.code, code)] : []))).orderBy(asc(tProduit.ordre), asc(tProduit.nom));
  const fs = ps.length ? await db.select().from(tFormule).where(and(inArray(tFormule.produitId, ps.map((p) => p.id)), eq(tFormule.actif, true))) : [];
  const ordre = { ESSENTIEL: 0, PRO: 1, ENTREPRISE: 2 } as Record<string, number>;
  return ps.map((p) => ({
    code: p.code, nom: p.nom, secteur: p.secteur, accroche: p.accroche, adresse: p.adresse, statut: p.statut, abonnementEnLigne: p.multiStructure !== false,
    licence: p.prixLicence ?? 0, maintenanceAnnuelle: p.maintenanceAnnuelle ?? 0, essaiJours: reglages.ESSAI_JOURS,
    formules: fs.filter((f) => f.produitId === p.id).sort((a, b) => (ordre[a.code] ?? 9) - (ordre[b.code] ?? 9)).map((f) => ({ code: f.code, nom: f.nom, prixMensuel: f.prixMensuel, prixAnnuel: f.prixAnnuel, utilisateursMax: f.utilisateursMax, details: f.details ? f.details.split('\n').map((l) => l.trim()).filter(Boolean) : undefined })),
  }));
}

export interface ContexteAbonnement { ab: typeof tAbonnement.$inferSelect; produit: typeof tProduit.$inferSelect; formule: typeof tFormule.$inferSelect; client: typeof tClient.$inferSelect }

export async function contexteAbonnement(db: Exec, orgId: string, id: string): Promise<ContexteAbonnement> {
  const [x] = await db.select({ ab: tAbonnement, produit: tProduit, formule: tFormule, client: tClient }).from(tAbonnement)
    .innerJoin(tProduit, eq(tProduit.id, tAbonnement.produitId)).innerJoin(tFormule, eq(tFormule.id, tAbonnement.formuleId)).innerJoin(tClient, eq(tClient.id, tAbonnement.clientId))
    .where(and(eq(tAbonnement.organisationId, orgId), eq(tAbonnement.id, id)));
  if (!x) throw new HttpError(404, 'Abonnement introuvable');
  return x;
}

const versProduit = (c: Pick<ContexteAbonnement, 'ab' | 'formule'>) => ({ statut: c.ab.statut, fin: c.ab.fin, formule: c.formule.code, utilisateursMax: c.formule.utilisateursMax ?? null });

/** Recopie l'état de l'abonnement dans le produit ; l'erreur est notée sur l'abonnement, sans faire échouer l'opération. */
export async function synchroniser(db: Db, orgId: string, id: string) {
  const c = await contexteAbonnement(db, orgId, id);
  try {
    await produits().majAbonnement({ code: c.produit.code, apiUrl: c.produit.apiUrl }, c.ab.slug, versProduit(c));
    await db.update(tAbonnement).set({ synchroLe: new Date().toISOString(), synchroErreur: null }).where(eq(tAbonnement.id, id));
    return { ok: true as const };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.update(tAbonnement).set({ synchroErreur: msg.slice(0, 500) }).where(eq(tAbonnement.id, id));
    return { ok: false as const, erreur: msg };
  }
}

const SLUG = /^[a-z0-9][a-z0-9-]{1,62}$/;

/** Client du compte IBKeys (titulaire), créé au premier essai. */
export async function clientDuCompte(db: Exec, orgId: string, userId: string) {
  const [c] = await db.select().from(tClient).where(and(eq(tClient.organisationId, orgId), eq(tClient.proprietaireId, userId))).orderBy(asc(tClient.createdAt));
  return c ?? null;
}

/**
 * Essai gratuit en libre-service : client (créé au besoin), abonnement ESSAI, structure créée dans le produit
 * avec le compte connecté comme responsable. Idempotent par (produit, slug) pour le même titulaire.
 */
export async function demarrerEssai(db: Db, user: { id: string; email: string; name: string }, d: {
  produit: string; formule: 'ESSENTIEL' | 'PRO' | 'ENTREPRISE'; etablissement: string; slug: string; ville?: string | null; telephone: string;
  client?: { nom?: string | null; type?: string | null; niu?: string | null } | null;
}, options: { bienvenue?: boolean } = {}) {
  if (!SLUG.test(d.slug)) throw new HttpError(400, 'Identifiant : minuscules, chiffres et tirets (2 à 63 caractères)');
  if (!user.email) throw new HttpError(400, 'Votre compte IBKeys doit avoir une adresse e-mail');
  const org = await orgIbtech(db);
  await assurerCatalogue(db, org.id);
  const produit = await produitParCode(db, org.id, d.produit);
  if (produit.statut !== 'EN_LIGNE' || produit.multiStructure === false) throw new HttpError(409, `${produit.nom} n'est pas encore proposé en abonnement en ligne`);
  const [formule] = await db.select().from(tFormule).where(and(eq(tFormule.produitId, produit.id), eq(tFormule.code, d.formule), eq(tFormule.actif, true)));
  if (!formule) throw new HttpError(400, 'Formule indisponible');
  const jour = jourDouala();

  const { abonnementId, client, nouveauClient } = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`essai:${produit.id}:${d.slug}`}))`);
    const [pris] = await tx.select({ id: tAbonnement.id, clientId: tAbonnement.clientId }).from(tAbonnement).where(and(eq(tAbonnement.produitId, produit.id), eq(tAbonnement.slug, d.slug)));
    let client = await clientDuCompte(tx, org.id, user.id);
    const nouveauClient = !client;
    if (pris) {
      if (!client || pris.clientId !== client.id) throw new HttpError(409, 'Cet identifiant est déjà utilisé : choisissez-en un autre');
      return { abonnementId: pris.id, client, nouveauClient: false };
    }
    if (client) {
      const [essai] = await tx.select({ id: tAbonnement.id }).from(tAbonnement).where(and(eq(tAbonnement.clientId, client.id), eq(tAbonnement.produitId, produit.id), eq(tAbonnement.statut, 'ESSAI')));
      if (essai) throw new HttpError(409, `Vous avez déjà un essai d’${produit.nom} en cours`);
    } else {
      client = (await tx.insert(tClient).values({ organisationId: org.id, createdBy: user.id, nom: d.client?.nom?.trim() || d.etablissement, type: d.client?.type ?? null, contact: user.name || null, telephone: d.telephone, email: user.email.toLowerCase(), ville: d.ville ?? null, niu: d.client?.niu ?? null, source: 'ESSAI', proprietaireId: user.id }).returning())[0]!;
    }
    const numero = await nextNumber(tx, org.id, 'Abonnement.numero', 'ABO');
    const [ab] = await tx.insert(tAbonnement).values({ organisationId: org.id, createdBy: user.id, numero, clientId: client!.id, produitId: produit.id, formuleId: formule.id, etablissement: d.etablissement.trim(), slug: d.slug, statut: 'ESSAI', cycle: 'MENSUEL', debut: jour, fin: ajouterJours(jour, reglages.ESSAI_JOURS), montant: 0 }).returning();
    await tx.insert(journal).values({ organisationId: org.id, userId: user.id, action: 'CREATE', entite: 'Abonnement', entiteId: ab!.id, details: { essai: true, produit: produit.code, slug: d.slug } });
    return { abonnementId: ab!.id, client: client!, nouveauClient };
  });

  const c = await contexteAbonnement(db, org.id, abonnementId);
  await produits().creerStructure({ code: produit.code, apiUrl: produit.apiUrl }, {
    slug: d.slug, nom: d.etablissement.trim(), ville: d.ville ?? null, telephone: d.telephone,
    responsable: { userId: user.id, email: user.email.toLowerCase(), nom: user.name || null }, abonnement: versProduit(c),
  }).catch(async (e) => {
    // La structure n'a pas pu être créée : l'abonnement est retiré pour pouvoir réessayer avec le même identifiant
    await db.delete(tAbonnement).where(eq(tAbonnement.id, abonnementId));
    if (nouveauClient) await db.delete(tClient).where(eq(tClient.id, client.id));
    if (e instanceof ErreurProduit && e.status === 409) throw new HttpError(409, 'Cet identifiant est déjà utilisé dans le produit : choisissez-en un autre');
    throw new HttpError(502, `Le produit n'a pas pu créer votre espace pour le moment. Réessayez dans une minute. (${e instanceof Error ? e.message : e})`);
  });
  await db.update(tAbonnement).set({ synchroLe: new Date().toISOString(), synchroErreur: null }).where(eq(tAbonnement.id, abonnementId));
  if (options.bienvenue !== false) await messageAuto(db, org.id, 'BIENVENUE', c.client, c.produit.id, `Bienvenue sur ${produit.nom}`,
    `Bonjour ${user.name || ''},\n\nVotre essai gratuit d’${produit.nom} pour « ${c.ab.etablissement} » est ouvert jusqu'au ${dateFr(c.ab.fin)}.\n\nAccès : ${produit.adresse}\nVotre espace client IBTech : ${reglages.CONSOLE_PUBLIC_URL}/compte\n\nÀ votre écoute,\nL'équipe IBTech`);
  return { abonnement: c.ab, produit: { code: produit.code, nom: produit.nom, adresse: produit.adresse }, clientId: client.id };
}

/** Facture de renouvellement (réutilise la facture émise en attente pour cet abonnement). */
export async function facturerRenouvellement(db: Db, orgId: string, abonnementId: string, d: { cycle: 'MENSUEL' | 'ANNUEL'; formuleId?: string | null; auteur: string }) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`facture:${abonnementId}`}))`);
    const c = await contexteAbonnement(tx, orgId, abonnementId);
    if (c.ab.statut === 'RESILIE') throw new HttpError(409, 'Abonnement résilié');
    let formule = c.formule;
    if (d.formuleId && d.formuleId !== formule.id) {
      const [f] = await tx.select().from(tFormule).where(and(eq(tFormule.id, d.formuleId), eq(tFormule.produitId, c.produit.id), eq(tFormule.actif, true)));
      if (!f) throw new HttpError(400, 'Formule indisponible pour ce produit');
      formule = f;
    }
    const mois = d.cycle === 'ANNUEL' ? 12 : 1;
    const montant = d.cycle === 'ANNUEL' ? formule.prixAnnuel : formule.prixMensuel;
    const objet = `${c.produit.nom} · formule ${formule.nom} · ${d.cycle === 'ANNUEL' ? '12 mois' : '1 mois'} · ${c.ab.etablissement}`;
    const [ouverte] = await tx.select().from(tFacture).where(and(eq(tFacture.abonnementId, abonnementId), eq(tFacture.statut, 'EMISE')));
    if (ouverte) {
      const [m] = await tx.update(tFacture).set({ objet, montant, periodeMois: mois, updatedAt: new Date().toISOString() }).where(eq(tFacture.id, ouverte.id)).returning();
      await tx.update(tAbonnement).set({ formuleId: formule.id, cycle: d.cycle, montant }).where(eq(tAbonnement.id, abonnementId));
      return m!;
    }
    const numero = await nextNumber(tx, orgId, 'Facture.numero', 'FAC');
    const [f] = await tx.insert(tFacture).values({ organisationId: orgId, createdBy: d.auteur, numero, clientId: c.client.id, abonnementId, objet, montant, periodeMois: mois, statut: 'EMISE', echeance: ajouterJours(jourDouala(), 7) }).returning();
    // La formule et la périodicité choisies s'appliquent au paiement
    await tx.update(tAbonnement).set({ formuleId: formule.id, cycle: d.cycle, montant }).where(eq(tAbonnement.id, abonnementId));
    return f!;
  });
}

/**
 * Paiement confirmé (Mobile Money vérifié chez l'opérateur, ou encaissement saisi par IBTech) :
 * facture payée ; si elle porte sur un abonnement, la période est prolongée et l'abonnement passe ACTIF.
 * Idempotent : un paiement déjà RÉUSSI ne prolonge pas deux fois.
 */
const METHODES: Record<string, string> = { MTN_MOMO: 'MTN Mobile Money', ORANGE_MONEY: 'Orange Money', ESPECES: 'Espèces', VIREMENT: 'Virement', CARTE: 'Carte bancaire', CHEQUE: 'Chèque' };

export async function confirmerPaiement(db: Db, orgId: string, paiementId: string, montantConfirme?: number) {
  const r = await db.transaction(async (tx) => {
    const [p] = await tx.select().from(tPaiement).where(and(eq(tPaiement.organisationId, orgId), eq(tPaiement.id, paiementId))).for('update');
    if (!p) throw new HttpError(404, 'Paiement introuvable');
    if (p.statut === 'REUSSI') return { deja: true as const, abonnementId: null as string | null };
    if (montantConfirme !== undefined && montantConfirme < p.montant) throw new HttpError(409, 'Montant confirmé inférieur au montant attendu');
    const [f] = await tx.select().from(tFacture).where(eq(tFacture.id, p.factureId)).for('update');
    if (!f || f.statut === 'ANNULEE') throw new HttpError(409, 'Facture annulée');
    await tx.update(tPaiement).set({ statut: 'REUSSI', date: new Date().toISOString(), updatedAt: new Date().toISOString() }).where(eq(tPaiement.id, p.id));
    const total = (await tx.select({ total: sql<number>`coalesce(sum(${tPaiement.montant}), 0)::int` }).from(tPaiement).where(and(eq(tPaiement.factureId, f.id), eq(tPaiement.statut, 'REUSSI'))))[0]!.total;
    if (total < f.montant || f.statut === 'PAYEE') return { deja: false as const, abonnementId: null };
    await tx.update(tFacture).set({ statut: 'PAYEE', payeeLe: jourDouala(), updatedAt: new Date().toISOString() }).where(eq(tFacture.id, f.id));
    if (!f.abonnementId) return { deja: false as const, abonnementId: null };
    const [ab] = await tx.select().from(tAbonnement).where(eq(tAbonnement.id, f.abonnementId)).for('update');
    const fin = prolonger(ab!.fin, f.periodeMois ?? 1);
    await tx.update(tAbonnement).set({ statut: 'ACTIF', fin, updatedAt: new Date().toISOString() }).where(eq(tAbonnement.id, ab!.id));
    await tx.insert(journal).values({ organisationId: orgId, userId: p.auteur ?? 'paiement', action: 'UPDATE', entite: 'Abonnement', entiteId: ab!.id, details: { paiement: p.numero, facture: f.numero, fin } });
    return { deja: false as const, abonnementId: ab!.id, paiement: p!, facture: f! };
  });
  if (r.abonnementId && 'facture' in r && r.facture && r.paiement) {
    await synchroniser(db, orgId, r.abonnementId);
    const c = await contexteAbonnement(db, orgId, r.abonnementId);
    const { paiement: p, facture: f } = r;
    // La facture PDF part en pièce jointe ; si sa génération échoue, l'e-mail part quand même avec le lien
    const pdf = await facturePdf(db, orgId, f.id).catch(() => null);
    const adresse = c.produit.adresse ? (() => { const u = new URL(c.produit.adresse!); return `${u.protocol}//${c.ab.slug}.${u.host}`; })() : null;
    await messageAuto(db, orgId, 'PAIEMENT', c.client, c.produit.id, `Paiement reçu · ${c.produit.nom} · facture ${f.numero}`,
      `Bonjour,\n\nNous avons bien reçu votre paiement. Merci !\n\n` +
      `Facture : ${f.numero}${pdf ? ' (en pièce jointe)' : ''}\nObjet : ${f.objet}\nMontant payé : ${fcfa(p.montant)}\nMode de paiement : ${METHODES[p.methode] ?? p.methode}${p.reference ? `\nRéférence : ${p.reference}` : ''}\nDate : ${dateFr(jourDouala())}\n\n` +
      `Votre abonnement ${c.produit.nom} (formule ${c.formule.nom}) pour « ${c.ab.etablissement} » est actif jusqu'au ${dateFr(c.ab.fin)}.\n\n` +
      `Vos factures et votre abonnement : ${adresse ? `${adresse}/abonnement` : `${reglages.CONSOLE_PUBLIC_URL}/compte`}\n\nMerci de votre confiance,\nL'équipe IBTech`,
      undefined, pdf ? [{ nom: `${f.numero}.pdf`, contenu: pdf }] : undefined);
  }
  return r;
}

/**
 * Passage des échéances : recalcule le statut de chaque abonnement selon la date, le recopie dans le produit,
 * et envoie les rappels (7 jours et 1 jour avant la fin) et l'avis de suspension, une fois chacun.
 */
export async function passerEcheances(db: Db, orgId: string, jour = jourDouala()) {
  const xs = await db.select({ ab: tAbonnement, produit: tProduit, formule: tFormule, client: tClient }).from(tAbonnement)
    .innerJoin(tProduit, eq(tProduit.id, tAbonnement.produitId)).innerJoin(tFormule, eq(tFormule.id, tAbonnement.formuleId)).innerJoin(tClient, eq(tClient.id, tAbonnement.clientId))
    .where(and(eq(tAbonnement.organisationId, orgId), ne(tAbonnement.statut, 'RESILIE')));
  const bilan = { changes: 0, rappels: 0, erreurs: 0 };
  for (const x of xs) {
    const nouveau = statutCalcule(x.ab.statut as Statut, x.ab.fin, jour);
    if (nouveau !== x.ab.statut) {
      await db.update(tAbonnement).set({ statut: nouveau, updatedAt: new Date().toISOString() }).where(eq(tAbonnement.id, x.ab.id));
      bilan.changes++;
      const s = await synchroniser(db, orgId, x.ab.id);
      if (!s.ok) bilan.erreurs++;
      if (nouveau === 'SUSPENDU') {
        await messageAuto(db, orgId, 'SUSPENSION', x.client, x.produit.id, `${x.produit.nom} · ${x.ab.etablissement} en lecture seule`,
          `Bonjour,\n\nL'abonnement ${x.produit.nom} de « ${x.ab.etablissement} » a pris fin le ${dateFr(x.ab.fin)}. Vos données restent consultables, mais la saisie est suspendue.\n\nRenouvelez en quelques secondes par MTN MoMo ou Orange Money : ${reglages.CONSOLE_PUBLIC_URL}/compte\n\nL'équipe IBTech`, `${x.ab.numero}:SUSPENSION:${x.ab.fin}`);
      }
    }
    const r = ecartJours(jour, x.ab.fin);
    if ((r === 7 || r === 1) && ['ESSAI', 'ACTIF'].includes(nouveau)) {
      const essai = nouveau === 'ESSAI';
      const envoye = await messageAuto(db, orgId, 'RAPPEL_ECHEANCE', x.client, x.produit.id, `${x.produit.nom} · ${essai ? 'fin de votre essai' : 'échéance de votre abonnement'} ${r === 1 ? 'demain' : 'dans 7 jours'}`,
        `Bonjour,\n\n${essai ? "L'essai gratuit" : "L'abonnement"} ${x.produit.nom} de « ${x.ab.etablissement} » se termine le ${dateFr(x.ab.fin)}.\n\n${essai ? 'Choisissez votre formule' : 'Renouvelez'} par MTN MoMo ou Orange Money : ${reglages.CONSOLE_PUBLIC_URL}/compte\nFormule ${x.formule.nom} : ${fcfa(x.formule.prixMensuel)} par mois, ou ${fcfa(x.formule.prixAnnuel)} par an.\n\nL'équipe IBTech`, `${x.ab.numero}:RAPPEL:${x.ab.fin}:${r}`);
      if (envoye) bilan.rappels++;
    }
  }
  return bilan;
}

/**
 * Message automatique au client (e-mail si possible), tracé dans Communications.
 * `cle` évite les doublons (même rappel, même échéance) : rien n'est envoyé si un message porte déjà cette clé.
 */
export async function messageAuto(db: Db, orgId: string, type: 'BIENVENUE' | 'RAPPEL_ECHEANCE' | 'PAIEMENT' | 'SUSPENSION', client: typeof tClient.$inferSelect, produitId: string | null, objet: string, corps: string, cle?: string, pieces?: PieceJointe[]) {
  if (cle) {
    const [deja] = await db.select({ id: tCommunication.id }).from(tCommunication).where(and(eq(tCommunication.organisationId, orgId), eq(tCommunication.clientId, client.id), sql`${tCommunication.auteur} = ${`auto:${cle}`}`));
    if (deja) return false;
  }
  const res = client.email ? await envoyerMessage({ canal: 'EMAIL', destinataires: [{ nom: client.contact ?? client.nom, email: client.email, telephone: client.telephone }], objet, corps, pieces }) : { envoyes: 0, echecs: 0, liens: [] };
  await db.insert(tCommunication).values({
    organisationId: orgId, createdBy: 'console', objet, canal: 'EMAIL', cible: 'CLIENT', clientId: client.id, produitId, corps, automatique: type,
    statut: res.envoyes ? 'ENVOYE' : client.email ? 'ECHEC' : 'BROUILLON', envoyeLe: res.envoyes ? new Date().toISOString() : null, destinataires: res.envoyes, auteur: cle ? `auto:${cle}` : 'auto',
  });
  return true;
}

/** Fiche client complète pour l'espace IBTech. */
export async function ficheClient(db: Db, orgId: string, clientId: string) {
  const [client] = await db.select().from(tClient).where(and(eq(tClient.organisationId, orgId), eq(tClient.id, clientId)));
  if (!client) throw new HttpError(404, 'Client introuvable');
  const abonnements = await db.select({ ab: tAbonnement, produit: tProduit.nom, code: tProduit.code, adresse: tProduit.adresse, formule: tFormule.nom }).from(tAbonnement).innerJoin(tProduit, eq(tProduit.id, tAbonnement.produitId)).innerJoin(tFormule, eq(tFormule.id, tAbonnement.formuleId)).where(eq(tAbonnement.clientId, clientId)).orderBy(asc(tProduit.nom));
  const factures = await db.select().from(tFacture).where(eq(tFacture.clientId, clientId)).orderBy(desc(tFacture.createdAt));
  const communications = await db.select().from(tCommunication).where(eq(tCommunication.clientId, clientId)).orderBy(desc(tCommunication.createdAt)).limit(50);
  return { client, abonnements: abonnements.map((x) => ({ ...x.ab, produit: x.produit, produitCode: x.code, adresse: x.adresse, formule: x.formule })), factures, communications };
}
