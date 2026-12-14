/**
 * Création des comptes de l'espace externe (parents, clients…) dans IBKeys, via le compte de service
 * délégué `<slug>-gestion` (client credentials). Le compte est placé dans le groupe du produit ;
 * le mot de passe est provisoire : IBKeys impose de le changer à la première connexion.
 * Désactivé tant que IBKEYS_ADMIN_CLIENT_SECRET n'est pas défini.
 */
import { randomInt } from 'node:crypto';
import { config } from '../config.js';

export interface CompteIbkeys {
  id: string;
  identifiant: string;
  /** Présent seulement si le compte vient d'être créé ou réinitialisé : à transmettre une seule fois. */
  motDePasse: string | null;
  existant: boolean;
}

export interface NouveauCompte {
  /** Identifiant de connexion (téléphone sans « + », ou e-mail). */
  identifiant: string;
  email?: string | null;
  prenom?: string;
  nom?: string;
}

export interface AdminIbkeys {
  creerOuTrouver(c: NouveauCompte): Promise<CompteIbkeys>;
  reinitialiser(id: string, identifiant: string): Promise<CompteIbkeys>;
}

/** Mot de passe provisoire lisible (sans 0/O, 1/l/I), 10 caractères. */
export function motDePasseProvisoire() {
  const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 10 }, () => a[randomInt(a.length)]).join('');
}

export function adminIbkeys(opts: { issuer: string; clientId: string; secret: string; groupe: string; fetchImpl?: typeof fetch }): AdminIbkeys {
  const f = opts.fetchImpl ?? fetch;
  const adminBase = opts.issuer.replace('/realms/', '/admin/realms/');
  let jeton: { valeur: string; expire: number } | null = null;

  async function token() {
    if (jeton && jeton.expire > Date.now() + 10_000) return jeton.valeur;
    const r = await f(`${opts.issuer}/protocol/openid-connect/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: opts.clientId, client_secret: opts.secret }),
    });
    if (!r.ok) throw new Error(`IBKeys : authentification du compte de service refusée (${r.status})`);
    const j = (await r.json()) as { access_token: string; expires_in: number };
    jeton = { valeur: j.access_token, expire: Date.now() + j.expires_in * 1000 };
    return jeton.valeur;
  }
  const appel = async (chemin: string, init: RequestInit = {}) =>
    f(`${adminBase}${chemin}`, { ...init, headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) } });

  async function chercher(identifiant: string) {
    const r = await appel(`/users?username=${encodeURIComponent(identifiant)}&exact=true`);
    if (!r.ok) throw new Error(`IBKeys : recherche du compte impossible (${r.status})`);
    const [u] = (await r.json()) as Array<{ id: string; username: string }>;
    return u;
  }

  return {
    async creerOuTrouver(c) {
      const identifiant = c.identifiant.toLowerCase();
      const motDePasse = motDePasseProvisoire();
      const r = await appel('/users', {
        method: 'POST',
        body: JSON.stringify({
          username: identifiant,
          email: c.email || undefined,
          firstName: c.prenom || undefined,
          lastName: c.nom || undefined,
          enabled: true,
          groups: [`/${opts.groupe}`],
          credentials: [{ type: 'password', value: motDePasse, temporary: true }],
          requiredActions: ['UPDATE_PASSWORD'],
        }),
      });
      if (r.status === 409) {
        const u = await chercher(identifiant);
        if (!u) throw new Error('IBKeys : un compte utilise déjà cet e-mail avec un autre identifiant');
        return { id: u.id, identifiant, motDePasse: null, existant: true };
      }
      if (!r.ok) throw new Error(`IBKeys : création du compte refusée (${r.status})`);
      const id = r.headers.get('location')?.split('/').pop() ?? (await chercher(identifiant))?.id;
      if (!id) throw new Error('IBKeys : compte créé mais introuvable');
      return { id, identifiant, motDePasse, existant: false };
    },
    async reinitialiser(id, identifiant) {
      const motDePasse = motDePasseProvisoire();
      const r = await appel(`/users/${encodeURIComponent(id)}/reset-password`, { method: 'PUT', body: JSON.stringify({ type: 'password', value: motDePasse, temporary: true }) });
      if (!r.ok) throw new Error(`IBKeys : réinitialisation refusée (${r.status})`);
      return { id, identifiant, motDePasse, existant: true };
    },
  };
}

let instance: AdminIbkeys | null | undefined;
/** Instance configurée depuis l'environnement, ou null si le secret du compte de service manque. */
export function adminIbkeysConfigure(): AdminIbkeys | null {
  if (instance === undefined) {
    instance = config.IBKEYS_ADMIN_CLIENT_SECRET
      ? adminIbkeys({ issuer: config.IBKEYS_ISSUER, clientId: config.IBKEYS_ADMIN_CLIENT_ID, secret: config.IBKEYS_ADMIN_CLIENT_SECRET, groupe: config.IBKEYS_CLIENT_ID })
      : null;
  }
  return instance;
}
/** Pour les tests. */
export const definirAdminIbkeys = (a: AdminIbkeys | null) => (instance = a);
