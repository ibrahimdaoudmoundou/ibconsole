/**
 * Essais gratuits validés par l'équipe IBTech.
 * 1. La vitrine dépose une demande (sans compte) : rien n'est créé, l'adresse demandée est seulement mise de côté.
 * 2. Un responsable IBTech (DIRECTION ou COMMERCIAL) valide ou refuse depuis la console.
 * 3. À la validation : compte IBKeys créé (ou retrouvé) — IBKeys envoie l'e-mail « définir votre mot de passe »,
 *    abonnement d'essai + structure dans le produit, adresse <slug>.<sous-domaine du produit>, e-mail de bienvenue.
 */
import { and, desc, eq, ne, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { journal } from '../db/core.js';
import { demandesEssai, tAbonnement, tClient, tFormule } from '../db/schema.js';
import { HttpError } from '../lib/http.js';
import { assurerCatalogue, demarrerEssai, messageAuto, orgIbtech, produitParCode } from './service.js';
import { exigerIbkeys } from './identites.js';
import { envoyerMessage } from './messages.js';
import { reglages } from './reglages.js';
import { dateFr } from './dates.js';

export const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** Noms jamais attribués : services d'IBTech, noms techniques, et noms qui faciliteraient une imitation. */
export const RESERVES = new Set([
  'www', 'api', 'app', 'apps', 'admin', 'administration', 'console', 'compte', 'comptes', 'login', 'connexion', 'auth', 'sso', 'oauth',
  'ibkeys', 'ibauth', 'ibpaid', 'paid', 'pay', 'paiement', 'paiements', 'facture', 'factures', 'mail', 'email', 'smtp', 'imap', 'pop',
  'mx', 'ns', 'ns1', 'ns2', 'dns', 'ftp', 'cdn', 'static', 'assets', 'media', 'files', 'docs', 'doc', 'aide', 'help', 'support',
  'status', 'statut', 'blog', 'news', 'demo', 'demonstration', 'test', 'tests', 'staging', 'dev', 'preview', 'beta', 'sandbox',
  'ibtech', 'ibgroup', 'ib-group', 'ibg', 'securite', 'security', 'banque', 'bank', 'mtn', 'orange', 'momo', 'gouv', 'gov',
  'minpostel', 'officiel', 'official', 'vitrine', 'gestion', 'espace', 'portail', 'root', 'system', 'systeme', 'null', 'undefined',
]);

/** Adresse publique d'une structure : https://<slug>.<hôte du produit>. */
export function adresseStructure(adresseProduit: string | null, slug: string) {
  if (!adresseProduit) return null;
  const u = new URL(adresseProduit);
  return `${u.protocol}//${slug}.${u.host}`;
}

/** Entrée de l'espace de gestion d'une structure : connexion IBKeys sur l'application, structure présélectionnée. */
export function lienGestion(adresseProduit: string | null, slug: string) {
  if (!adresseProduit) return null;
  const u = new URL(adresseProduit);
  return `${u.protocol}//${u.host}/?connexion=1&structure=${encodeURIComponent(slug)}`;
}

export function controlerSlug(slug: string) {
  if (!SLUG.test(slug) || slug.length < 3) return 'Adresse : 3 à 63 caractères, minuscules, chiffres et tirets (sans tiret au début ni à la fin)';
  if (RESERVES.has(slug) || slug.startsWith('xn--')) return 'Cette adresse est réservée : choisissez-en une autre';
  return null;
}

/** L'adresse est-elle libre pour ce produit ? (abonnements existants + demandes non refusées) */
export async function adresseLibre(db: Db, produitCode: string, slug: string) {
  const err = controlerSlug(slug);
  if (err) return { libre: false, raison: err };
  const org = await orgIbtech(db);
  const produit = await produitParCode(db, org.id, produitCode);
  const [ab] = await db.select({ id: tAbonnement.id }).from(tAbonnement).where(and(eq(tAbonnement.produitId, produit.id), eq(tAbonnement.slug, slug)));
  const [dem] = await db.select({ id: demandesEssai.id }).from(demandesEssai).where(and(eq(demandesEssai.produit, produit.code), eq(demandesEssai.slug, slug), ne(demandesEssai.statut, 'REFUSEE')));
  if (ab || dem) return { libre: false, raison: 'Cette adresse est déjà prise : choisissez-en une autre' };
  return { libre: true, raison: null, adresse: adresseStructure(produit.adresse, slug) };
}

export interface NouvelleDemande {
  produit: string; formule: 'ESSENTIEL' | 'PRO' | 'ENTREPRISE'; etablissement: string; slug: string; typeStructure?: string | null;
  ville?: string | null; nom: string; email: string; telephone: string; message?: string | null; ip?: string | null;
}

export async function deposerDemande(db: Db, d: NouvelleDemande) {
  const org = await orgIbtech(db);
  await assurerCatalogue(db, org.id);
  const produit = await produitParCode(db, org.id, d.produit);
  if (produit.statut !== 'EN_LIGNE' || produit.multiStructure === false) throw new HttpError(409, `${produit.nom} n'est pas encore proposé en essai en ligne`);
  const [formule] = await db.select({ id: tFormule.id }).from(tFormule).where(and(eq(tFormule.produitId, produit.id), eq(tFormule.code, d.formule), eq(tFormule.actif, true)));
  if (!formule) throw new HttpError(400, 'Formule indisponible');
  const email = d.email.trim().toLowerCase();
  // Une seule demande en attente par e-mail et par application
  const [enCours] = await db.select({ numero: demandesEssai.numero }).from(demandesEssai).where(and(eq(demandesEssai.organisationId, org.id), eq(demandesEssai.produit, produit.code), eq(demandesEssai.email, email), eq(demandesEssai.statut, 'EN_ATTENTE')));
  if (enCours) throw new HttpError(409, `Une demande est déjà en cours d'examen pour cette adresse e-mail (${enCours.numero})`);
  const libre = await adresseLibre(db, produit.code, d.slug);
  if (!libre.libre) throw new HttpError(409, libre.raison!);
  const n = Number(((await db.execute(sql`select count(*)::int + 1 as n from demandes_essai where organisation_id = ${org.id}`)).rows[0] as { n: number } | undefined)?.n ?? 1);
  const numero = `ESS-${new Date().getFullYear()}-${String(n).padStart(5, '0')}`;
  let dem;
  try {
    [dem] = await db.insert(demandesEssai).values({ organisationId: org.id, numero, produit: produit.code, formule: d.formule, etablissement: d.etablissement.trim(), slug: d.slug,
      typeStructure: d.typeStructure ?? null, ville: d.ville ?? null, nom: d.nom.trim(), email, telephone: d.telephone.trim(), message: d.message ?? null, ip: d.ip ?? null }).returning();
  } catch {
    throw new HttpError(409, 'Cette adresse vient d\'être demandée : choisissez-en une autre');
  }
  const adresse = adresseStructure(produit.adresse, d.slug);
  await envoyerMessage({ canal: 'EMAIL', destinataires: [{ nom: 'Équipe IBTech', email: reglages.EMAIL_EQUIPE, telephone: null }],
    objet: `Essai à valider : ${d.etablissement} (${produit.nom})`,
    corps: `Nouvelle demande d'essai ${numero}\n\nApplication : ${produit.nom} (${d.formule})\nStructure : ${d.etablissement}${d.ville ? ` — ${d.ville}` : ''}\nAdresse demandée : ${adresse}\nContact : ${d.nom} — ${email} — ${d.telephone}\n${d.message ? `\nMessage : ${d.message}\n` : ''}\nÀ valider ou refuser : ${reglages.CONSOLE_PUBLIC_URL}/essais` }).catch(() => undefined);
  await envoyerMessage({ canal: 'EMAIL', destinataires: [{ nom: d.nom, email, telephone: d.telephone }],
    objet: `Votre demande d'essai d’${produit.nom} est bien reçue`,
    corps: `Bonjour ${d.nom},\n\nNous avons bien reçu votre demande d'essai gratuit d’${produit.nom} pour « ${d.etablissement} » (${numero}).\nL'équipe IBTech l'examine et vous répond rapidement, en général sous 24 heures ouvrées.\n\nSi elle est acceptée, vous recevrez :\n- un e-mail d'IBKeys pour définir votre mot de passe ;\n- l'adresse de votre vitrine et de votre espace de gestion : ${adresse}\n\nÀ votre écoute,\nL'équipe IBTech\ncontact@ibtech.click · +237 682 27 87 93` }).catch(() => undefined);
  return { numero: dem!.numero, adresse };
}

export async function listerDemandes(db: Db, orgId: string, statut?: string) {
  const w = statut ? and(eq(demandesEssai.organisationId, orgId), eq(demandesEssai.statut, statut)) : eq(demandesEssai.organisationId, orgId);
  return db.select().from(demandesEssai).where(w).orderBy(desc(demandesEssai.createdAt)).limit(300);
}

async function demandeEnAttente(db: Db, orgId: string, id: string) {
  // Verrou : deux responsables ne peuvent pas traiter la même demande en même temps
  const [d] = await db.update(demandesEssai).set({ statut: 'EN_COURS' }).where(and(eq(demandesEssai.organisationId, orgId), eq(demandesEssai.id, id), eq(demandesEssai.statut, 'EN_ATTENTE'))).returning();
  if (!d) throw new HttpError(409, 'Demande déjà traitée ou introuvable');
  return d;
}

export async function validerDemande(db: Db, orgId: string, id: string, qui: { id: string; nom: string }) {
  const d = await demandeEnAttente(db, orgId, id);
  try {
    const api = exigerIbkeys();
    const [prenom, ...reste] = d.nom.split(/\s+/);
    let compte = await api.compteParEmail(d.email);
    const nouveau = !compte;
    if (!compte) compte = await api.creerCompte({ email: d.email, prenom, nom: reste.join(' ') || null });
    const essai = await demarrerEssai(db, { id: compte.id, email: d.email, name: d.nom },
      { produit: d.produit, formule: d.formule as 'PRO', etablissement: d.etablissement, slug: d.slug, ville: d.ville, telephone: d.telephone,
        client: { nom: d.etablissement, type: d.typeStructure ?? null } }, { bienvenue: false });
    const adresse = adresseStructure(essai.produit.adresse, d.slug);
    const gestion = lienGestion(essai.produit.adresse, d.slug) ?? `${reglages.CONSOLE_PUBLIC_URL}/compte`;
    if (nouveau || !compte.emailVerifie) {
      // Après le mot de passe, IBKeys ramène la personne dans son espace de gestion (repli : espace client de la Console)
      await api.envoyerDefinitionMotDePasse(compte.id, { clientId: d.produit, url: gestion, doubleAuth: true })
        .catch(() => api.envoyerDefinitionMotDePasse(compte!.id, { clientId: reglages.IBKEYS_CLIENT_CONSOLE, url: `${reglages.CONSOLE_PUBLIC_URL}/compte`, doubleAuth: true }));
    }
    const org = await orgIbtech(db);
    const [client] = await db.select().from(tClient).where(eq(tClient.id, essai.clientId));
    await messageAuto(db, org.id, 'BIENVENUE', client!, null, `Votre essai d’${essai.produit.nom} est validé`,
      `Bonjour ${d.nom},\n\nBonne nouvelle : votre essai gratuit d’${essai.produit.nom} pour « ${d.etablissement} » est validé, jusqu'au ${dateFr(essai.abonnement.fin)}.\n\n` +
      `Votre adresse : ${adresse}\nC'est la seule à retenir :\n- votre vitrine publique (à partager à vos clients) : ${adresse}\n- votre espace de gestion : ${adresse}/gestion\n- votre abonnement (renouvellement, factures, paiement Mobile Money) : ${adresse}/abonnement\n\n` +
      (nouveau || !compte.emailVerifie ? `Vous allez recevoir un e-mail d'IBKeys (« IBKeys · IBTech ») intitulé « Activez votre compte IBTech ». Le lien est valable 72 heures. En l'ouvrant :\n1. vous confirmez votre adresse e-mail ;\n2. vous choisissez votre mot de passe ;\n3. vous activez la double authentification avec IBAuth : installez IBAuth sur votre téléphone (https://ibauth.ibtech.click), scannez le QR code affiché et saisissez le code à 6 chiffres ;\n4. vous notez vos codes de secours : imprimez-les et rangez-les hors du téléphone, ils servent si vous le perdez.\nEnsuite, à chaque connexion : votre e-mail, votre mot de passe, puis le code affiché par IBAuth. Plus rapide : dans IBKeys › Mon compte › Sécurité, ajoutez une clé d'accès (empreinte, visage ou code PIN de votre appareil).\n\n` : `Connectez-vous avec votre compte IBKeys habituel (${d.email}) et le code de votre application IBAuth.\n\n`) +
      `Dans votre espace, la page « Ma vitrine » vous permet de personnaliser votre site : logo, couleurs, textes, photos.\n\nÀ votre écoute,\nL'équipe IBTech\ncontact@ibtech.click · +237 682 27 87 93`);
    await db.update(demandesEssai).set({ statut: 'VALIDEE', traitePar: qui.nom, traiteLe: new Date().toISOString(), compteIbkeys: compte.id, abonnementId: essai.abonnement.id, erreur: null }).where(eq(demandesEssai.id, d.id));
    await db.insert(journal).values({ organisationId: orgId, userId: qui.id, action: 'UPDATE', entite: 'DemandeEssai', entiteId: d.id, details: { decision: 'VALIDEE', slug: d.slug, produit: d.produit, nouveauCompte: nouveau } });
    return { statut: 'VALIDEE', adresse, nouveauCompte: nouveau, abonnementId: essai.abonnement.id, clientId: essai.clientId };
  } catch (e) {
    // La demande revient en attente avec l'erreur : le responsable peut réessayer
    await db.update(demandesEssai).set({ statut: 'EN_ATTENTE', erreur: e instanceof Error ? e.message.slice(0, 1000) : String(e) }).where(eq(demandesEssai.id, d.id));
    throw e;
  }
}

export async function refuserDemande(db: Db, orgId: string, id: string, motif: string, qui: { id: string; nom: string }) {
  const d = await demandeEnAttente(db, orgId, id);
  await db.update(demandesEssai).set({ statut: 'REFUSEE', motif, traitePar: qui.nom, traiteLe: new Date().toISOString() }).where(eq(demandesEssai.id, d.id));
  await db.insert(journal).values({ organisationId: orgId, userId: qui.id, action: 'UPDATE', entite: 'DemandeEssai', entiteId: d.id, details: { decision: 'REFUSEE', motif } });
  await envoyerMessage({ canal: 'EMAIL', destinataires: [{ nom: d.nom, email: d.email, telephone: d.telephone }],
    objet: `Votre demande d'essai (${d.numero})`,
    corps: `Bonjour ${d.nom},\n\nNous ne pouvons pas donner suite à votre demande d'essai gratuit pour « ${d.etablissement} ».\nMotif : ${motif}\n\nVous pouvez nous écrire à contact@ibtech.click ou au +237 682 27 87 93 : nous trouverons la meilleure formule avec vous.\n\nL'équipe IBTech` }).catch(() => undefined);
  return { statut: 'REFUSEE' };
}
