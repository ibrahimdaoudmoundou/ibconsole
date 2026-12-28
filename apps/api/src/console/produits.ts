/**
 * Client de l'API plateforme des produits (POST/PUT /api/plateforme/…), clé dérivée du secret maître.
 * Remplaçable dans les tests (definirClientProduits).
 */
import { cleProduit } from './reglages.js';

export interface AbonnementProduit { statut: string; fin: string; formule: string | null; utilisateursMax: number | null }
/** Identité d'une structure dans un produit (logo en data URL PNG/JPEG/WebP, couleur #RRGGBB). */
export interface ProfilStructure { nom?: string; sigle?: string | null; ville?: string | null; adresse?: string | null; telephone?: string | null; email?: string | null; siteWeb?: string | null; niu?: string | null; logo?: string | null; couleur?: string | null }
export interface MembreProduit { id: string; userId: string | null; email: string; nom: string | null; role: string; actif: boolean; createdAt: string }
export interface ClientProduits {
  creerStructure(p: Cible, s: { slug: string; nom: string; ville?: string | null; telephone?: string | null; responsable: { userId?: string | null; email: string; nom?: string | null }; abonnement: AbonnementProduit; profil?: Omit<ProfilStructure, 'nom' | 'ville' | 'telephone'> | null }): Promise<{ cree: boolean }>;
  majAbonnement(p: Cible, slug: string, a: AbonnementProduit): Promise<void>;
  resume(p: Cible, slug: string): Promise<{ nom: string; profil?: ProfilStructure; membres: number; abonnement: AbonnementProduit }>;
  majProfil(p: Cible, slug: string, profil: ProfilStructure): Promise<ProfilStructure>;
  demonstration?(p: Cible, slug: string): Promise<{ crees: Record<string, number>; sautes: Record<string, string> }>;
  roles(p: Cible): Promise<{ personnel: string[]; externes: string[] }>;
  membres(p: Cible, slug: string): Promise<MembreProduit[]>;
  inviter(p: Cible, slug: string, m: { email: string; nom?: string | null; role: string }): Promise<MembreProduit>;
  modifierMembre(p: Cible, slug: string, id: string, m: { role?: string; actif?: boolean }): Promise<MembreProduit>;
}
export interface Cible { code: string; apiUrl: string | null }

export class ErreurProduit extends Error {
  constructor(public status: number, message: string) { super(message); }
}

function clientHttp(f: typeof fetch = fetch): ClientProduits {
  async function appel<T>(p: Cible, chemin: string, init: RequestInit = {}): Promise<T> {
    const cle = cleProduit(p.code);
    if (!cle) throw new ErreurProduit(503, 'Liaison avec les produits non configurée (CONSOLE_SECRET_MAITRE)');
    // Application connectée (sans API plateforme) : ses comptes se gèrent dans l'application et dans IBKeys
    if (!p.apiUrl) throw new ErreurProduit(501, `${p.code} est une application connectée : ses comptes et sa structure se gèrent dans l'application elle-même (et dans IBKeys). La Console tient l'abonnement, les factures, les paiements et l'assistance.`);
    let r: Response;
    try {
      // Les produits sur offre gratuite peuvent dormir : jusqu'à ~60 s au réveil
      r = await f(`${p.apiUrl.replace(/\/$/, '')}/api/plateforme${chemin}`, { ...init, headers: { Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) }, signal: AbortSignal.timeout(90_000) });
    } catch (e) {
      throw new ErreurProduit(504, `${p.code} ne répond pas (${e instanceof Error ? e.message : 'délai dépassé'})`);
    }
    const b = await r.json().catch(() => ({}));
    if (!r.ok) throw new ErreurProduit(r.status, `${p.code} : ${(b as { error?: string }).error ?? r.statusText}`);
    return b as T;
  }
  return {
    // Application connectée : rien à créer chez elle, elle lit son abonnement auprès de la Console (/api/public/connecteur)
    async creerStructure(p, s) { if (!p.apiUrl) return { cree: false }; return appel(p, '/organisations', { method: 'POST', body: JSON.stringify(s) }); },
    async majAbonnement(p, slug, a) { if (!p.apiUrl) return; await appel(p, `/organisations/${encodeURIComponent(slug)}/abonnement`, { method: 'PUT', body: JSON.stringify(a) }); },
    async resume(p, slug) { return appel(p, `/organisations/${encodeURIComponent(slug)}`); },
    async majProfil(p, slug, profil) { return appel(p, `/organisations/${encodeURIComponent(slug)}/profil`, { method: 'PUT', body: JSON.stringify(profil) }); },
    async demonstration(p, slug) { return appel(p, `/organisations/${encodeURIComponent(slug)}/demonstration`, { method: 'POST', body: '{}' }); },
    async roles(p) { return appel(p, '/roles'); },
    async membres(p, slug) { return appel(p, `/organisations/${encodeURIComponent(slug)}/membres`); },
    async inviter(p, slug, m) { return appel(p, `/organisations/${encodeURIComponent(slug)}/membres`, { method: 'POST', body: JSON.stringify(m) }); },
    async modifierMembre(p, slug, id, m) { return appel(p, `/organisations/${encodeURIComponent(slug)}/membres/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(m) }); },
  };
}

let client: ClientProduits = clientHttp();
export const produits = () => client;
export const definirClientProduits = (c: ClientProduits) => (client = c);
