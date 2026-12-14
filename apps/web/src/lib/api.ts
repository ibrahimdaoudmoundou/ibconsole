import { kc } from './auth';

const ORG_KEY = 'ibtech.organisation';
export const currentOrg = () => {
  try { return localStorage.getItem(ORG_KEY) ?? ''; } catch { return ''; }
};
export const setCurrentOrg = (slug: string) => {
  try { localStorage.setItem(ORG_KEY, slug); } catch { /* navigation privée */ }
};

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: Array<{ champ: string; message: string }>) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  await kc.updateToken(30).catch(() => kc.login());
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${kc.token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const org = currentOrg();
  if (org) headers.set('X-Organisation', org);
  const res = await fetch(`/api${path}`, { ...init, headers });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.error ?? res.statusText, body.details);
  return body as T;
}

/** Appel sans connexion, pour les pages publiques (/p/…) : routes /api/public uniquement. */
export async function apiPublic<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const res = await fetch(`/api/public${path}`, { ...init, headers });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.error ?? res.statusText, body.details);
  return body as T;
}

export interface Page<T> { data: T[]; total: number; page: number; pageSize: number }
export type Row = Record<string, unknown> & { id: string; createdAt: string; updatedAt: string };

export interface Organisation {
  id: string; slug: string; nom: string; ville: string | null; role: string; langue: string;
  /** Abonnement tenu par IBTech Console (null : structure hors abonnement). */
  /** Identité réglée par la console ou par la direction (logo en data URL, couleur #RRGGBB). */
  sigle?: string | null; logo?: string | null; couleur?: string | null;
  abonnementStatut?: string | null; abonnementFin?: string | null; abonnementFormule?: string | null; utilisateursMax?: number | null;
}
export interface Me {
  user: { id: string; email: string; name: string; roles: string[] };
  organisations: Organisation[];
  canCreateOrganisation: boolean;
  consoleUrl?: string;
}

/**
 * Ouvre un PDF de l'API dans un nouvel onglet. La fenêtre est ouverte tout de suite (dans le geste de
 * l'utilisateur, sinon les bloqueurs de fenêtres la refusent), puis reçoit le document authentifié.
 */
export async function ouvrirPdf(path: string) {
  const fenetre = window.open('', '_blank');
  try {
    await kc.updateToken(30);
    const headers: Record<string, string> = { Authorization: `Bearer ${kc.token}` };
    const org = currentOrg();
    if (org) headers['X-Organisation'] = org;
    const res = await fetch(`/api${path}`, { headers });
    if (!res.ok) throw new ApiError(res.status, ((await res.json().catch(() => ({}))) as { error?: string }).error ?? `Erreur ${res.status}`);
    const url = URL.createObjectURL(await res.blob());
    if (fenetre) fenetre.location.href = url; else window.location.assign(url);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    fenetre?.close();
    throw e;
  }
}
