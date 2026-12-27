/**
 * /p/essai — demande d'essai gratuit, sans compte. Rien n'est créé avant la validation par l'équipe IBTech :
 * à la validation, la personne reçoit l'e-mail d'IBKeys pour définir son mot de passe, puis l'adresse de sa
 * vitrine et de son espace de gestion : <adresse>.<application>.ibtech.click.
 */
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Clock, Globe, KeyRound, ShieldCheck } from 'lucide-react';
import { apiPublic } from '../lib/api';
import { Logo } from '../components/ui';
import { erreur, Montant } from './commun';

interface Formule { code: string; nom: string; prixMensuel: number; utilisateursMax: number | null }
interface Produit { code: string; nom: string; secteur: string | null; adresse: string | null; statut: string; abonnementEnLigne: boolean; essaiJours: number; formules: Formule[] }

const slugDe = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const hote = (adresse: string | null) => { try { return adresse ? new URL(adresse).host : 'ibtech.click'; } catch { return 'ibtech.click'; } };
const TYPES: [string, string][] = [['ENTREPRISE', 'Entreprise'], ['ECOLE', 'École'], ['CLINIQUE', 'Clinique / santé'], ['EGLISE', 'Église'], ['ONG', 'ONG / association'], ['ADMINISTRATION', 'Administration'], ['PARTICULIER', 'Particulier'], ['AUTRE', 'Autre']];

export function EssaiPublic() {
  const [sp] = useSearchParams();
  const cat = useQuery({ queryKey: ['catalogue-public'], queryFn: () => apiPublic<Produit[]>('/catalogue') });
  const [f, setF] = useState({ produit: sp.get('produit') ?? '', formule: sp.get('formule') ?? 'PRO', etablissement: '', slug: '', typeStructure: '', ville: '', nom: '', email: '', telephone: '', message: '', conditions: false, site: '' });
  const [slugTouche, setSlugTouche] = useState(false);
  const [dispo, setDispo] = useState<{ libre: boolean; raison: string | null; adresse?: string } | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fait, setFait] = useState<{ numero: string; adresse: string | null } | null>(null);
  const produits = useMemo(() => (cat.data ?? []).filter((p) => p.statut === 'EN_LIGNE' && p.abonnementEnLigne), [cat.data]);
  const produit = produits.find((p) => p.code === f.produit);

  // Vérification de l'adresse pendant la saisie (anti-rebond)
  useEffect(() => {
    setDispo(null);
    if (!f.produit || f.slug.length < 3) return;
    const t = setTimeout(() => {
      apiPublic<{ libre: boolean; raison: string | null; adresse?: string }>(`/essais/adresse?produit=${encodeURIComponent(f.produit)}&slug=${encodeURIComponent(f.slug)}`).then(setDispo).catch(() => setDispo(null));
    }, 400);
    return () => clearTimeout(t);
  }, [f.produit, f.slug]);

  async function envoyer(e: FormEvent) {
    e.preventDefault();
    setErr(null); setEnvoi(true);
    try {
      const r = await apiPublic<{ numero: string; adresse: string | null }>('/essais', { method: 'POST', body: JSON.stringify({ ...f, typeStructure: f.typeStructure || null, ville: f.ville || null, message: f.message || null, site: f.site || undefined }) });
      setFait(r);
      window.scrollTo({ top: 0 });
    } catch (x) { setErr(erreur(x)); } finally { setEnvoi(false); }
  }

  return (
    <div className="min-h-dvh bg-mist text-ink">
      <header className="border-b border-regle bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 md:px-8">
          <a href="/" className="flex items-center gap-2" aria-label="Accueil IBTech"><Logo /></a>
          <a href="/?connexion=1" className="btn-ghost text-sm">J'ai déjà un compte</a>
        </div>
      </header>
      <main id="contenu" className="mx-auto max-w-5xl px-4 py-10 md:px-8">
        {fait ? (
          <section className="space-y-6">
            <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-teal"><CheckCircle2 className="size-5" /> Demande reçue · {fait.numero}</p>
            <h1 className="font-display text-4xl leading-tight">Merci, votre demande est entre de bonnes mains.</h1>
            <p className="max-w-2xl text-lg text-ink-soft">L'équipe IBTech l'examine et vous répond rapidement, en général sous 24 heures ouvrées. Un e-mail de confirmation vient de partir vers <strong>{f.email}</strong>.</p>
            <ol className="grid gap-3 md:grid-cols-3">
              {[
                { i: <ShieldCheck className="size-5" />, t: 'Validation par IBTech', x: 'Nous vérifions votre demande. Rien n\'est créé avant.' },
                { i: <KeyRound className="size-5" />, t: 'Votre mot de passe', x: 'Vous recevez un e-mail d\'IBKeys pour vérifier votre adresse et définir votre mot de passe.' },
                { i: <Globe className="size-5" />, t: 'Votre adresse', x: fait.adresse ? `Votre vitrine et votre gestion s'ouvrent sur ${fait.adresse.replace('https://', '')}` : 'Votre vitrine et votre espace de gestion s\'ouvrent.' },
              ].map((s, k) => (
                <li key={k} className="border border-regle bg-surface p-4"><p className="flex items-center gap-2 font-semibold">{s.i}{s.t}</p><p className="mt-1 text-sm text-ink-soft">{s.x}</p></li>
              ))}
            </ol>
            <a href="/" className="btn-ghost">Retour à l'accueil</a>
          </section>
        ) : (
          <div className="space-y-8">
            <div>
              <p className="text-sm font-semibold uppercase tracking-widest text-ink-soft">Essai gratuit</p>
              <h1 className="mt-1 font-display text-4xl leading-tight">Demandez votre essai, avec votre vitrine à votre nom</h1>
              <p className="mt-3 max-w-2xl text-ink-soft">{produit?.essaiJours ?? 30} jours gratuits, sans engagement. Après validation par l'équipe IBTech, vous recevez une adresse à votre nom : une vitrine à partager à vos clients et votre espace de gestion.</p>
              <p className="mt-2 flex items-center gap-2 text-sm text-ink-soft"><Clock className="size-4" /> Réponse en général sous 24 heures ouvrées.</p>
            </div>
            {cat.error && <p role="alert" className="text-danger">{erreur(cat.error)}</p>}
            <form onSubmit={envoyer} className="grid gap-5 md:grid-cols-2">
              <fieldset className="md:col-span-2">
                <legend className="label">Application</legend>
                <div className="mt-1 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {produits.map((p) => (
                    <label key={p.code} className={`flex cursor-pointer items-start gap-2.5 border-2 px-3 py-2.5 text-sm ${f.produit === p.code ? 'border-navy-950 bg-surface' : 'border-regle bg-surface/60'}`}>
                      <input type="radio" name="produit" required className="mt-1" checked={f.produit === p.code} onChange={() => setF({ ...f, produit: p.code })} />
                      <span><span className="font-semibold">{p.nom}</span><span className="block text-ink-soft">{p.secteur}</span></span>
                    </label>
                  ))}
                  {!cat.data && !cat.error && <p className="text-ink-soft">Chargement des applications…</p>}
                </div>
              </fieldset>
              {produit && (
                <fieldset className="md:col-span-2">
                  <legend className="label">Formule pendant l'essai</legend>
                  <div className="mt-1 grid gap-2 sm:grid-cols-3">
                    {produit.formules.map((x) => (
                      <label key={x.code} className={`flex cursor-pointer items-baseline justify-between gap-2 border-2 px-3 py-2.5 text-sm ${f.formule === x.code ? 'border-navy-950 bg-surface' : 'border-regle'}`}>
                        <span className="flex items-baseline gap-2"><input type="radio" name="formule" checked={f.formule === x.code} onChange={() => setF({ ...f, formule: x.code })} /><span className="font-semibold">{x.nom}</span></span>
                        <span className="text-right text-ink-soft"><Montant v={x.prixMensuel} /> /mois<span className="block text-xs">{x.utilisateursMax ? `${x.utilisateursMax} utilisateurs` : 'illimité'}</span></span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <div><label className="label" htmlFor="d-etab">Nom de votre structure</label><input id="d-etab" className="input" required minLength={2} maxLength={160} autoComplete="organization" value={f.etablissement} onChange={(e) => setF({ ...f, etablissement: e.target.value, slug: slugTouche ? f.slug : slugDe(e.target.value) })} /></div>
              <div>
                <label className="label" htmlFor="d-type">Type de structure</label>
                <select id="d-type" className="input" value={f.typeStructure} onChange={(e) => setF({ ...f, typeStructure: e.target.value })}>
                  <option value="">— Choisir —</option>
                  {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="label" htmlFor="d-slug">Votre adresse</label>
                <div className="mt-1 flex items-stretch">
                  <span className="flex items-center border border-r-0 border-regle bg-surface px-3 text-sm text-ink-soft">https://</span>
                  <input id="d-slug" className="input montant !mt-0 min-w-0 flex-1" required minLength={3} maxLength={63} pattern="[a-z0-9]([a-z0-9\-]*[a-z0-9])?" value={f.slug} onChange={(e) => { setSlugTouche(true); setF({ ...f, slug: e.target.value.toLowerCase() }); }} aria-describedby="d-slug-aide" />
                  <span className="flex items-center border border-l-0 border-regle bg-surface px-3 text-sm text-ink-soft">.{hote(produit?.adresse ?? null)}</span>
                </div>
                <p id="d-slug-aide" className={`mt-1 text-sm ${dispo ? (dispo.libre ? 'text-teal' : 'text-danger') : 'text-ink-soft'}`} aria-live="polite">
                  {dispo ? (dispo.libre ? `Disponible : ${dispo.adresse?.replace('https://', '')}` : dispo.raison) : 'Minuscules, chiffres et tirets. C\'est l\'adresse que vous partagerez à vos clients.'}
                </p>
              </div>
              <div><label className="label" htmlFor="d-nom">Votre nom</label><input id="d-nom" className="input" required minLength={2} maxLength={160} autoComplete="name" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></div>
              <div><label className="label" htmlFor="d-email">E-mail</label><input id="d-email" className="input" required type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /><p className="mt-1 text-xs text-ink-soft">Il deviendra votre identifiant IBKeys.</p></div>
              <div><label className="label" htmlFor="d-tel">Téléphone (WhatsApp)</label><input id="d-tel" className="input" required type="tel" inputMode="tel" autoComplete="tel" placeholder="6XX XX XX XX" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} /></div>
              <div><label className="label" htmlFor="d-ville">Ville</label><input id="d-ville" className="input" autoComplete="address-level2" value={f.ville} onChange={(e) => setF({ ...f, ville: e.target.value })} /></div>
              <div className="md:col-span-2"><label className="label" htmlFor="d-msg">Votre besoin (facultatif)</label><textarea id="d-msg" className="input min-h-24" maxLength={2000} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></div>
              {/* Champ piège : invisible pour les personnes, rempli par les robots */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden"><label htmlFor="d-site">Site</label><input id="d-site" tabIndex={-1} autoComplete="off" value={f.site} onChange={(e) => setF({ ...f, site: e.target.value })} /></div>
              <label className="flex items-start gap-2.5 text-sm md:col-span-2">
                <input type="checkbox" className="mt-1" required checked={f.conditions} onChange={(e) => setF({ ...f, conditions: e.target.checked })} />
                <span>J'accepte que IB GROUP SARL (IBTech) traite ces informations pour examiner ma demande et ouvrir mon essai. Elles ne sont ni vendues ni partagées.</span>
              </label>
              {err && <p role="alert" className="text-sm text-danger md:col-span-2">{err}</p>}
              <div className="flex flex-wrap items-center gap-4 md:col-span-2">
                <button className="btn-accent px-5 py-3 text-base" disabled={envoi || !produit || dispo?.libre === false}>{envoi ? 'Envoi…' : 'Envoyer ma demande'} <ArrowRight className="size-4" /></button>
                <Link to="/demande?type=CONTACT" className="text-sm underline">Une question ? Contactez IBTech</Link>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
