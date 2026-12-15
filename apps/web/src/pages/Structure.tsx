/**
 * Ma structure : l'identité du locataire (nom, sigle, coordonnées, logo, couleur), affichée dans toute
 * l'application et sur ses documents. Modifiable par la direction ; consultable par tous les membres.
 */
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { spec } from '@ibconsole/shared';
import { api, ApiError } from '../lib/api';
import { useSession } from '../lib/session';
import { PageHeader, ErrorBox } from '../components/ui';
import { Embleme } from '../components/Structure';

interface Profil { slug: string; nom: string; sigle: string | null; ville: string | null; adresse: string | null; telephone: string | null; email: string | null; siteWeb: string | null; niu: string | null; logo: string | null; couleur: string | null }
const CHAMPS: { k: keyof Profil; fr: string; en: string; type?: string; auto?: string }[] = [
  { k: 'nom', fr: 'Nom de la structure', en: 'Organisation name', auto: 'organization' },
  { k: 'sigle', fr: 'Sigle', en: 'Acronym' },
  { k: 'ville', fr: 'Ville', en: 'City', auto: 'address-level2' },
  { k: 'adresse', fr: 'Adresse', en: 'Address', auto: 'street-address' },
  { k: 'telephone', fr: 'Téléphone', en: 'Phone', type: 'tel', auto: 'tel' },
  { k: 'email', fr: 'E-mail', en: 'E-mail', type: 'email', auto: 'email' },
  { k: 'siteWeb', fr: 'Site web', en: 'Website', type: 'url', auto: 'url' },
  { k: 'niu', fr: 'NIU (numéro contribuable)', en: 'Tax number (NIU)' },
];

/** Réduit l'image choisie à 256 px de côté au plus, en PNG (logo net, poids léger). */
async function reduireLogo(f: File): Promise<string> {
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

export function Structure() {
  const { i18n } = useTranslation();
  const en = i18n.language === 'en';
  const { org } = useSession();
  const qc = useQueryClient();
  const d = useQuery({ queryKey: ['structure', org?.slug], queryFn: () => api<Profil>('/structure') });
  const [f, setF] = useState<Profil | null>(null);
  const [etat, setEtat] = useState<'' | 'envoi' | 'ok'>('');
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (d.data) setF(d.data); }, [d.data]);
  const direction = org?.role === spec.roles[0] || org?.role === 'ADMIN';

  if (d.error) return <ErrorBox error={d.error} />;
  if (!f) return <p className="text-ink-soft">…</p>;

  async function choisirLogo(e: ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    setErr(null);
    try { setF({ ...f!, logo: await reduireLogo(fichier) }); } catch { setErr(en ? 'This image cannot be read.' : 'Image illisible.'); }
  }
  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    setEtat('envoi'); setErr(null);
    try {
      const { slug: _s, ...corps } = f!;
      void _s;
      const r = await api<Profil>('/structure', { method: 'PUT', body: JSON.stringify(corps) });
      setF(r); setEtat('ok');
      await qc.invalidateQueries({ queryKey: ['me'] });
    } catch (x) { setErr(x instanceof ApiError ? (x.details?.map((d) => d.message).join(' · ') || x.message) : String(x)); setEtat(''); }
  }

  return (
    <>
      <PageHeader title={en ? 'My organisation' : 'Ma structure'} subtitle={en ? 'Name, contact details and logo shown in the application and on documents.' : "Nom, coordonnées et logo affichés dans l'application et sur les documents."} />
      <form onSubmit={enregistrer} className="grid max-w-4xl gap-8 lg:grid-cols-[220px_1fr]">
        <fieldset disabled={!direction} className="space-y-3">
          <legend className="label">{en ? 'Logo and colour' : 'Logo et couleur'}</legend>
          <Embleme org={f} taille="lg" />
          {direction && (
            <div className="space-y-2 text-sm">
              <label className="btn-ghost cursor-pointer px-3 py-1.5">{en ? 'Choose an image' : 'Choisir une image'}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void choisirLogo(e)} /></label>
              {f.logo && <button type="button" className="block underline" onClick={() => setF({ ...f, logo: null })}>{en ? 'Remove logo' : 'Retirer le logo'}</button>}
            </div>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="color" className="h-9 w-12 cursor-pointer rounded border border-line" value={f.couleur ?? '#1f6f4a'} onChange={(e) => setF({ ...f, couleur: e.target.value })} />
            <span>{f.couleur ?? (en ? 'Default colour' : 'Couleur par défaut')}</span>
          </label>
          <p className="text-xs text-ink-soft">{en ? 'PNG, JPEG or WebP; reduced to 256 px.' : 'PNG, JPEG ou WebP ; réduite à 256 px.'}</p>
        </fieldset>
        <fieldset disabled={!direction} className="grid gap-4 sm:grid-cols-2">
          {CHAMPS.map((c) => (
            <div key={c.k} className={c.k === 'nom' || c.k === 'adresse' ? 'sm:col-span-2' : ''}>
              <label className="label" htmlFor={`s-${c.k}`}>{en ? c.en : c.fr}</label>
              <input id={`s-${c.k}`} className="input" type={c.type ?? 'text'} autoComplete={c.auto} required={c.k === 'nom'} minLength={c.k === 'nom' ? 2 : undefined}
                value={(f[c.k] as string | null) ?? ''} onChange={(e) => setF({ ...f, [c.k]: e.target.value })} />
            </div>
          ))}
          <p className="text-sm text-ink-soft sm:col-span-2">{en ? 'Identifier' : 'Identifiant'} : <span className="font-mono">{f.slug}</span></p>
          {err && <p role="alert" className="text-sm text-danger sm:col-span-2">{err}</p>}
          {etat === 'ok' && <p role="status" className="text-sm text-teal-600 sm:col-span-2">{en ? 'Saved.' : 'Enregistré.'}</p>}
          {direction ? <div className="sm:col-span-2"><button className="btn-primary" disabled={etat === 'envoi'}>{en ? 'Save' : 'Enregistrer'}</button></div>
            : <p className="text-sm text-ink-soft sm:col-span-2">{en ? 'Only the management can change these details.' : 'Seule la direction peut modifier ces informations.'}</p>}
        </fieldset>
      </form>
    </>
  );
}
