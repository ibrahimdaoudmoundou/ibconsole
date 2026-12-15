/**
 * Identité d'un établissement (entreprise × application) : nom, sigle, coordonnées, logo, couleur.
 * Réglée depuis la console, elle est recopiée dans le produit : ses utilisateurs voient l'application à leur nom.
 */
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api';
import { Embleme } from '../components/Structure';
import { Bloc, erreur } from './commun';

export interface Profil { nom: string; sigle: string | null; ville: string | null; adresse: string | null; telephone: string | null; email: string | null; siteWeb: string | null; niu: string | null; logo: string | null; couleur: string | null }
export const PROFIL_VIDE: Profil = { nom: '', sigle: null, ville: null, adresse: null, telephone: null, email: null, siteWeb: null, niu: null, logo: null, couleur: null };

const CHAMPS: { k: keyof Profil; l: string; type?: string; large?: boolean }[] = [
  { k: 'nom', l: "Nom affiché de l'établissement", large: true },
  { k: 'sigle', l: 'Sigle' },
  { k: 'ville', l: 'Ville' },
  { k: 'adresse', l: 'Adresse', large: true },
  { k: 'telephone', l: 'Téléphone', type: 'tel' },
  { k: 'email', l: 'E-mail', type: 'email' },
  { k: 'siteWeb', l: 'Site web', type: 'url' },
  { k: 'niu', l: 'NIU' },
];

/** Réduit l'image à 256 px de côté au plus (PNG, ou WebP si trop lourde). */
export async function reduireLogo(f: File): Promise<string> {
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const r = Math.min(1, 256 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * r)); c.height = Math.max(1, Math.round(img.height * r));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const png = c.toDataURL('image/png');
    if (png.length <= 150_000) return png;
    // Trop lourd : JPEG (lisible dans les PDF, contrairement au WebP), sur fond blanc
    const g = c.getContext('2d')!;
    g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.88);
  } finally { URL.revokeObjectURL(url); }
}

/** Champs d'identité, réutilisés à la création d'un abonnement et sur la page d'accès. */
export function ChampsProfil({ f, setF, sansNom = false }: { f: Profil; setF: (p: Profil) => void; sansNom?: boolean }) {
  const [err, setErr] = useState<string | null>(null);
  async function choisir(e: ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    try { setErr(null); setF({ ...f, logo: await reduireLogo(fichier) }); } catch { setErr('Image illisible'); }
  }
  return (
    <div className="grid gap-6 md:grid-cols-[180px_1fr]">
      <div className="space-y-3 text-sm">
        <span className="label">Logo et couleur</span>
        <Embleme org={{ nom: f.nom || '?', sigle: f.sigle, logo: f.logo, couleur: f.couleur }} taille="lg" />
        <label className="btn-ghost cursor-pointer px-3 py-1.5">Choisir une image<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void choisir(e)} /></label>
        {f.logo && <button type="button" className="block underline" onClick={() => setF({ ...f, logo: null })}>Retirer le logo</button>}
        <label className="flex items-center gap-2"><input type="color" className="h-9 w-12 cursor-pointer border border-regle" value={f.couleur ?? '#1f6f4a'} onChange={(e) => setF({ ...f, couleur: e.target.value })} /><span className="montant">{f.couleur ?? 'par défaut'}</span></label>
        {err && <p role="alert" className="text-danger">{err}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {CHAMPS.filter((c) => !(sansNom && c.k === 'nom')).map((c) => (
          <label key={c.k} className={c.large ? 'sm:col-span-2' : ''}>
            <span className="label">{c.l}</span>
            <input className="input" type={c.type ?? 'text'} required={c.k === 'nom'} minLength={c.k === 'nom' ? 2 : undefined} value={(f[c.k] as string | null) ?? ''} onChange={(e) => setF({ ...f, [c.k]: e.target.value })} />
          </label>
        ))}
      </div>
    </div>
  );
}

/** Bloc de la page d'accès : lit l'identité dans le produit, la modifie, la renvoie. */
export function ProfilEtablissement({ abonnementId, produit }: { abonnementId: string; produit: string }) {
  const qc = useQueryClient();
  const d = useQuery({ queryKey: ['cs-profil', abonnementId], queryFn: () => api<{ profil: Partial<Profil> }>(`/cs/abonnements/${abonnementId}/profil`) });
  const [f, setF] = useState<Profil | null>(null);
  const [etat, setEtat] = useState<'' | 'envoi' | 'ok'>('');
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (d.data) setF({ ...PROFIL_VIDE, ...d.data.profil }); }, [d.data]);

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    setEtat('envoi'); setErr(null);
    try {
      await api(`/cs/abonnements/${abonnementId}/profil`, { method: 'PUT', body: JSON.stringify(f) });
      setEtat('ok');
      await qc.invalidateQueries({ queryKey: ['cs-acces', abonnementId] });
    } catch (x) { setErr(x instanceof ApiError && x.details?.length ? x.details.map((y) => y.message).join(' · ') : erreur(x)); setEtat(''); }
  }

  return (
    <Bloc titre="Identité de l'établissement">
      {d.error ? <p role="alert" className="text-sm text-danger">{erreur(d.error)}</p> : !f ? <p className="text-sm text-ink-soft">Lecture dans {produit}…</p> : (
        <form onSubmit={enregistrer} className="space-y-4">
          <p className="text-sm text-ink-soft">Ce nom, ce logo et ces coordonnées s'affichent dans {produit} pour tous les utilisateurs de l'établissement, et sur ses documents.</p>
          <ChampsProfil f={f} setF={(p) => { setF(p); setEtat(''); }} />
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-primary" disabled={etat === 'envoi'}>{etat === 'envoi' ? `Envoi à ${produit}…` : `Enregistrer dans ${produit}`}</button>
            {etat === 'ok' && <span role="status" className="text-sm text-teal-600">Enregistré dans {produit}.</span>}
            {err && <span role="alert" className="text-sm text-danger">{err}</span>}
          </div>
        </form>
      )}
    </Bloc>
  );
}
