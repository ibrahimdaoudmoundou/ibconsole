/**
 * Vue IBKeys de la console : applications (clients OIDC), rôles, comptes, double authentification, sessions,
 * connexions récentes, et actions d'administration via le compte de service `ibconsole-gestion`
 * (rôles realm-management : view-users, manage-users, view-clients, view-events, query-groups).
 * Chaque élément porte un lien direct vers la console d'administration IBKeys.
 */
import { config } from '../config.js';
import { HttpError } from '../lib/http.js';
import { motDePasseProvisoire } from '../auth/ibkeys-admin.js';
import { reglages } from './reglages.js';

const TECHNIQUES = new Set(['account', 'account-console', 'admin-cli', 'broker', 'realm-management', 'security-admin-console']);

export interface Application { id: string; clientId: string; nom: string; type: 'spa' | 'serveur' | 'service'; actif: boolean; adresse: string | null; lien: string }
export interface Compte { id: string; identifiant: string; email: string | null; nom: string; actif: boolean; emailVerifie: boolean; creeLe: string | null; lien: string }
export interface DetailCompte extends Compte { doubleAuth: boolean; cleSecurite: boolean; actionsRequises: string[]; sessions: { debut: string; derniere: string; ip: string; applications: string[] }[]; rolesParApplication: Record<string, string[]> }

export interface ApiIbkeys {
  applications(): Promise<Application[]>;
  roles(appId: string): Promise<string[]>;
  comptesApplication(appId: string): Promise<(Compte & { roles: string[] })[]>;
  compteParEmail(email: string): Promise<Compte | null>;
  detail(userId: string): Promise<DetailCompte>;
  attribuerRole(userId: string, appId: string, role: string, retirer?: boolean): Promise<void>;
  activer(userId: string, actif: boolean): Promise<void>;
  reinitialiserDoubleAuth(userId: string): Promise<number>;
  deconnecter(userId: string): Promise<void>;
  motDePasseProvisoire(userId: string): Promise<string>;
  /** Crée un compte (identifiant = e-mail), sans mot de passe : la personne le définit via l'e-mail d'IBKeys. */
  creerCompte(c: { email: string; prenom?: string | null; nom?: string | null }): Promise<Compte>;
  /** Envoie l'e-mail IBKeys « vérifier l'adresse et définir le mot de passe » (lien valable `duree` secondes). */
  /** E-mail d'activation : adresse, mot de passe et, si doubleAuth, liaison d'IBAuth (code à 6 chiffres). */
  envoyerDefinitionMotDePasse(userId: string, retour: { clientId: string; url: string; doubleAuth?: boolean }, duree?: number): Promise<void>;
  evenements(filtre: { clientId?: string; userId?: string; type?: 'LOGIN' | 'LOGIN_ERROR'; max?: number }): Promise<{ date: string; type: string; application: string | null; compte: string | null; ip: string | null; erreur: string | null }[]>;
}

const lienCompte = (id: string) => `${reglages.IBKEYS_CONSOLE_URL}/users/${id}/settings`;
export const liensIbkeys = {
  compte: lienCompte,
  application: (id: string) => `${reglages.IBKEYS_CONSOLE_URL}/clients/${id}/settings`,
  roles: (id: string) => `${reglages.IBKEYS_CONSOLE_URL}/clients/${id}/roles`,
  evenements: () => `${reglages.IBKEYS_CONSOLE_URL}/events`,
  comptes: () => `${reglages.IBKEYS_CONSOLE_URL}/users`,
};

type U = { id: string; username: string; email?: string; firstName?: string; lastName?: string; enabled: boolean; emailVerified?: boolean; createdTimestamp?: number; requiredActions?: string[] };
const versCompte = (u: U): Compte => ({ id: u.id, identifiant: u.username, email: u.email ?? null, nom: [u.firstName, u.lastName].filter(Boolean).join(' ') || u.username, actif: u.enabled, emailVerifie: !!u.emailVerified, creeLe: u.createdTimestamp ? new Date(u.createdTimestamp).toISOString() : null, lien: lienCompte(u.id) });

export function apiIbkeys(opts: { issuer: string; clientId: string; secret: string; fetchImpl?: typeof fetch }): ApiIbkeys {
  const f = opts.fetchImpl ?? fetch;
  const base = opts.issuer.replace('/realms/', '/admin/realms/');
  let jeton: { v: string; exp: number } | null = null;
  async function token() {
    if (jeton && jeton.exp > Date.now() + 10_000) return jeton.v;
    const r = await f(`${opts.issuer}/protocol/openid-connect/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: opts.clientId, client_secret: opts.secret }), signal: AbortSignal.timeout(90_000) });
    if (!r.ok) throw new HttpError(502, `IBKeys : compte de service refusé (${r.status})`);
    const j = (await r.json()) as { access_token: string; expires_in: number };
    jeton = { v: j.access_token, exp: Date.now() + j.expires_in * 1000 };
    return jeton.v;
  }
  async function appel<T>(chemin: string, init: RequestInit = {}): Promise<T> {
    const r = await f(`${base}${chemin}`, { ...init, headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) }, signal: AbortSignal.timeout(90_000) });
    if (r.status === 403) throw new HttpError(502, 'IBKeys refuse cette action au compte de service de la console (droits realm-management à compléter)');
    if (r.status === 404) throw new HttpError(404, 'Élément introuvable dans IBKeys');
    if (!r.ok) throw new HttpError(502, `IBKeys : erreur ${r.status}`);
    if (r.status === 204) return undefined as T;
    const t = await r.text();
    return (t ? JSON.parse(t) : undefined) as T;
  }
  const clientUuid = async (appId: string) => {
    const [c] = await appel<{ id: string }[]>(`/clients?clientId=${encodeURIComponent(appId)}`);
    if (!c) throw new HttpError(404, `Application ${appId} inconnue dans IBKeys`);
    return c.id;
  };

  return {
    async applications() {
      const cs = await appel<Array<{ id: string; clientId: string; name?: string; enabled: boolean; publicClient?: boolean; serviceAccountsEnabled?: boolean; standardFlowEnabled?: boolean; rootUrl?: string; baseUrl?: string }>>('/clients?max=500');
      return cs.filter((c) => !TECHNIQUES.has(c.clientId)).map((c) => ({ id: c.id, clientId: c.clientId, nom: c.name || c.clientId, type: c.publicClient ? 'spa' : c.serviceAccountsEnabled && !c.standardFlowEnabled ? 'service' : 'serveur', actif: c.enabled, adresse: c.rootUrl || c.baseUrl || null, lien: liensIbkeys.application(c.id) }) as Application).sort((a, b) => a.clientId.localeCompare(b.clientId));
    },
    async roles(appId) {
      const id = await clientUuid(appId);
      return (await appel<{ name: string }[]>(`/clients/${id}/roles`)).map((r) => r.name).sort();
    },
    async comptesApplication(appId) {
      const id = await clientUuid(appId);
      const roles = (await appel<{ name: string }[]>(`/clients/${id}/roles`)).map((r) => r.name);
      const parCompte = new Map<string, Compte & { roles: string[] }>();
      for (const role of roles) {
        const us = await appel<U[]>(`/clients/${id}/roles/${encodeURIComponent(role)}/users?max=1000`);
        for (const u of us) {
          const c = parCompte.get(u.id) ?? { ...versCompte(u), roles: [] };
          c.roles.push(role);
          parCompte.set(u.id, c);
        }
      }
      return [...parCompte.values()].sort((a, b) => a.identifiant.localeCompare(b.identifiant));
    },
    async compteParEmail(email) {
      const [u] = await appel<U[]>(`/users?email=${encodeURIComponent(email)}&exact=true`);
      return u ? versCompte(u) : null;
    },
    async detail(userId) {
      const u = await appel<U>(`/users/${encodeURIComponent(userId)}`);
      const creds = await appel<{ id: string; type: string }[]>(`/users/${encodeURIComponent(userId)}/credentials`);
      const sessions = await appel<Array<{ start: number; lastAccess: number; ipAddress: string; clients: Record<string, string> }>>(`/users/${encodeURIComponent(userId)}/sessions`);
      const mappings = await appel<{ clientMappings?: Record<string, { client: string; mappings: { name: string }[] }> }>(`/users/${encodeURIComponent(userId)}/role-mappings`);
      return {
        ...versCompte(u), actionsRequises: u.requiredActions ?? [],
        doubleAuth: creds.some((c) => c.type === 'otp'), cleSecurite: creds.some((c) => c.type.startsWith('webauthn')),
        sessions: sessions.map((s) => ({ debut: new Date(s.start).toISOString(), derniere: new Date(s.lastAccess).toISOString(), ip: s.ipAddress, applications: Object.values(s.clients ?? {}) })),
        rolesParApplication: Object.fromEntries(Object.values(mappings.clientMappings ?? {}).filter((m) => !TECHNIQUES.has(m.client)).map((m) => [m.client, m.mappings.map((x) => x.name)])),
      };
    },
    async attribuerRole(userId, appId, role, retirer = false) {
      const id = await clientUuid(appId);
      const rep = await appel<{ id: string; name: string }>(`/clients/${id}/roles/${encodeURIComponent(role)}`);
      await appel(`/users/${encodeURIComponent(userId)}/role-mappings/clients/${id}`, { method: retirer ? 'DELETE' : 'POST', body: JSON.stringify([{ id: rep.id, name: rep.name }]) });
    },
    async activer(userId, actif) {
      await appel(`/users/${encodeURIComponent(userId)}`, { method: 'PUT', body: JSON.stringify({ enabled: actif }) });
    },
    async reinitialiserDoubleAuth(userId) {
      const creds = await appel<{ id: string; type: string }[]>(`/users/${encodeURIComponent(userId)}/credentials`);
      const otp = creds.filter((c) => c.type === 'otp');
      for (const c of otp) await appel(`/users/${encodeURIComponent(userId)}/credentials/${c.id}`, { method: 'DELETE' });
      // À la prochaine connexion, IBKeys redemande la configuration (IBAuth)
      const u = await appel<U>(`/users/${encodeURIComponent(userId)}`);
      const actions = new Set([...(u.requiredActions ?? []), 'CONFIGURE_TOTP']);
      await appel(`/users/${encodeURIComponent(userId)}`, { method: 'PUT', body: JSON.stringify({ requiredActions: [...actions] }) });
      return otp.length;
    },
    async deconnecter(userId) {
      await appel(`/users/${encodeURIComponent(userId)}/logout`, { method: 'POST' });
    },
    async motDePasseProvisoire(userId) {
      const mdp = motDePasseProvisoire();
      await appel(`/users/${encodeURIComponent(userId)}/reset-password`, { method: 'PUT', body: JSON.stringify({ type: 'password', value: mdp, temporary: true }) });
      return mdp;
    },
    async creerCompte({ email, prenom, nom }) {
      const mail = email.trim().toLowerCase();
      const r = await f(`${base}/users`, { method: 'POST', headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(90_000),
        body: JSON.stringify({ username: mail, email: mail, firstName: prenom ?? undefined, lastName: nom ?? undefined, enabled: true, emailVerified: false, requiredActions: ['VERIFY_EMAIL', 'UPDATE_PASSWORD'] }) });
      if (r.status === 403) throw new HttpError(502, 'IBKeys refuse la création de compte au compte de service de la console (rôle manage-users)');
      if (r.status !== 201 && r.status !== 409) throw new HttpError(502, `IBKeys : création du compte impossible (${r.status})`);
      const c = await this.compteParEmail(mail);
      if (!c) throw new HttpError(502, 'IBKeys : compte créé mais introuvable');
      return c;
    },
    async envoyerDefinitionMotDePasse(userId, retour, duree = 72 * 3600) {
      const q = new URLSearchParams({ client_id: retour.clientId, redirect_uri: retour.url, lifespan: String(duree) });
      await appel(`/users/${encodeURIComponent(userId)}/execute-actions-email?${q}`, { method: 'PUT', body: JSON.stringify(['VERIFY_EMAIL', 'UPDATE_PASSWORD', ...(retour.doubleAuth ? ['CONFIGURE_TOTP'] : [])]) });
    },
    async evenements({ clientId, userId, type, max = 50 }) {
      const q = new URLSearchParams({ max: String(Math.min(max, 200)) });
      if (clientId) q.set('client', clientId);
      if (userId) q.set('user', userId);
      for (const t of type ? [type] : ['LOGIN', 'LOGIN_ERROR']) q.append('type', t);
      const es = await appel<Array<{ time: number; type: string; clientId?: string; userId?: string; ipAddress?: string; error?: string; details?: { username?: string } }>>(`/events?${q}`);
      return es.map((e) => ({ date: new Date(e.time).toISOString(), type: e.type, application: e.clientId ?? null, compte: e.details?.username ?? e.userId ?? null, ip: e.ipAddress ?? null, erreur: e.error ?? null }));
    },
  };
}

let instance: ApiIbkeys | null | undefined;
/** API configurée, ou null tant que le secret du compte de service manque (la vue l'indique). */
export function ibkeys(): ApiIbkeys | null {
  if (instance === undefined) instance = config.IBKEYS_ADMIN_CLIENT_SECRET ? apiIbkeys({ issuer: config.IBKEYS_ISSUER, clientId: config.IBKEYS_ADMIN_CLIENT_ID, secret: config.IBKEYS_ADMIN_CLIENT_SECRET }) : null;
  return instance;
}
export const definirIbkeys = (a: ApiIbkeys | null) => (instance = a);
export function exigerIbkeys() {
  const a = ibkeys();
  if (!a) throw new HttpError(503, 'Liaison IBKeys non configurée : renseignez IBKEYS_ADMIN_CLIENT_SECRET (compte de service ibconsole-gestion)');
  return a;
}
