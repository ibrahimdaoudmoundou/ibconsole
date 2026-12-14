/**
 * Paiements mobiles (MTN MoMo, Orange Money) — interface commune à tous les produits IBTech.
 * Implémentation fournie : NotchPay (./notchpay.ts), activée par la variable NOTCHPAY_PUBLIC_KEY.
 * Sans fournisseur configuré, seuls les encaissements manuels (espèces, virement…) sont proposés.
 */
export type MethodePaiement = 'MTN_MOMO' | 'ORANGE_MONEY' | 'ESPECES' | 'VIREMENT' | 'CARTE';
export type StatutPaiement = 'EN_ATTENTE' | 'REUSSI' | 'ECHOUE' | 'ANNULE';
export type MethodeMobile = Extract<MethodePaiement, 'MTN_MOMO' | 'ORANGE_MONEY'>;

export interface DemandePaiement {
  montant: number; // FCFA, entier
  telephone: string; // +2376XXXXXXXX
  methode: MethodeMobile;
  /** Notre identifiant (unique), renvoyé par le fournisseur dans ses notifications. */
  reference: string;
  description: string;
  client: { nom: string; email?: string | null };
}

export interface EtatPaiement {
  statut: StatutPaiement;
  /** Montant confirmé par le fournisseur (contrôlé avant d'enregistrer l'encaissement). */
  montant?: number;
  motif?: string;
}

export interface FournisseurPaiement {
  nom: string;
  /** Envoie la demande de paiement au téléphone du client (confirmation par code secret). */
  demander(d: DemandePaiement): Promise<{ referenceExterne: string; statut: StatutPaiement }>;
  /** Interroge le fournisseur : seule source de vérité pour valider un paiement. */
  statut(referenceExterne: string): Promise<EtatPaiement>;
  /** Vérifie la signature d'une notification (corps brut + en-têtes). */
  signatureValide(corpsBrut: Buffer, entetes: Record<string, string | string[] | undefined>): boolean;
}

let fournisseur: FournisseurPaiement | null = null;
export const configurerFournisseur = (f: FournisseurPaiement | null) => (fournisseur = f);
export const fournisseurPaiement = () => fournisseur;

/** Numéro camerounais normalisé (+2376XXXXXXXX) ou null s'il est invalide. */
export function telephoneCameroun(saisie: string): string | null {
  const chiffres = saisie.replace(/\D/g, '').replace(/^00/, '');
  const local = chiffres.startsWith('237') ? chiffres.slice(3) : chiffres;
  return /^6\d{8}$/.test(local) ? `+237${local}` : null;
}

/** Opérateur probable d'après le préfixe (le client peut toujours choisir). */
export function operateurProbable(telephone: string): MethodeMobile | null {
  const n = telephoneCameroun(telephone);
  if (!n) return null;
  const p = Number(n.slice(4, 7)); // 6XY
  // Préfixes sûrs uniquement ; pour les autres, l'utilisateur choisit l'opérateur
  if ((p >= 670 && p <= 679) || (p >= 680 && p <= 683) || (p >= 650 && p <= 654)) return 'MTN_MOMO';
  if ((p >= 690 && p <= 699) || (p >= 655 && p <= 659)) return 'ORANGE_MONEY';
  return null;
}
