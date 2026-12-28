/**
 * Gestes de la console accrochés aux fiches : nouvel abonnement (crée l'établissement dans le produit),
 * conversion d'une demande, clé de licence, envoi d'une communication, facture (PDF), lien vers la fiche client.
 */
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText } from 'lucide-react';
import { api, ouvrirPdf, type Page, type Row } from '../lib/api';
import { Bloc, Entete, erreur, Montant } from './commun';
import { ChampsProfil, PROFIL_VIDE, type Profil } from './ProfilEtablissement';

type Formule = Row & { produitId: string; code: string; nom: string; prixMensuel: number; prixAnnuel: number; utilisateursMax: number | null; actif: boolean };
type Produit = Row & { code: string; nom: string; statut: string };
type Client = Row & { nom: string; email: string | null; contact: string | null; telephone: string | null; ville: string | null };

const slugDe = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

export function NouvelAbonnement() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const clients = useQuery({ queryKey: ['e', 'Client', 'tous'], queryFn: () => api<Page<Client>>('/e/Client?page=1&pageSize=200') });
  const produits = useQuery({ queryKey: ['e', 'Produit', 'tous'], queryFn: () => api<Page<Produit>>('/e/Produit?page=1&pageSize=100') });
  const formules = useQuery({ queryKey: ['e', 'Formule', 'tous'], queryFn: () => api<Page<Formule>>('/e/Formule?page=1&pageSize=200') });
  const [f, setF] = useState({ clientId: sp.get('client') ?? '', produitId: '', formuleId: '', etablissement: '', slug: '', statut: 'ESSAI', cycle: 'MENSUEL', mois: 1, email: '', nom: '', existante: false });
  const [profil, setProfil] = useState<Profil>(PROFIL_VIDE);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const client = clients.data?.data.find((c) => c.id === f.clientId);
  const choix = (formules.data?.data ?? []).filter((x) => x.produitId === f.produitId && x.actif !== false);
  const formule = choix.find((x) => x.id === f.formuleId);

  async function creer(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      await api('/cs/abonnements', { method: 'POST', body: JSON.stringify({
        clientId: f.clientId, formuleId: f.formuleId, etablissement: f.etablissement, slug: f.slug, statut: f.statut, cycle: f.cycle, mois: Number(f.mois),
        responsable: f.existante && !(f.email || client?.email) ? null : { email: f.email || client?.email || '', nom: f.nom || client?.contact || null }, existante: f.existante,
        ville: profil.ville || client?.ville || null, telephone: profil.telephone || client?.telephone || null,
        profil: { sigle: profil.sigle, adresse: profil.adresse, email: profil.email, siteWeb: profil.siteWeb, niu: profil.niu, logo: profil.logo, couleur: profil.couleur },
      }) });
      await qc.invalidateQueries({ queryKey: ['cs-client', f.clientId] });
      nav(`/clients/${f.clientId}`);
    } catch (x) { setErr(erreur(x)); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-8">
      <Entete surtitre="Ventes" titre="Nouvel abonnement">
        <p className="mt-2 max-w-2xl text-sm text-ink-soft">L'établissement est créé dans l'application choisie, avec son responsable. Il se connecte ensuite avec son compte IBKeys (même e-mail).</p>
      </Entete>
      <form onSubmit={creer} className="grid max-w-3xl gap-5 md:grid-cols-2">
        <label className="md:col-span-2"><span className="label">Client</span>
          <select className="input" required value={f.clientId} onChange={(e) => setF({ ...f, clientId: e.target.value })}><option value="">Choisir…</option>{clients.data?.data.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
        </label>
        <label><span className="label">Application</span>
          <select className="input" required value={f.produitId} onChange={(e) => setF({ ...f, produitId: e.target.value, formuleId: '' })}><option value="">Choisir…</option>{produits.data?.data.filter((p) => p.statut !== 'RETIRE').map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select>
        </label>
        <label><span className="label">Formule</span>
          <select className="input" required value={f.formuleId} onChange={(e) => setF({ ...f, formuleId: e.target.value })}><option value="">Choisir…</option>{choix.map((x) => <option key={x.id} value={x.id}>{x.nom} · {x.utilisateursMax ?? '∞'} utilisateurs</option>)}</select>
        </label>
        <label><span className="label">Nom de l'établissement</span><input className="input" required minLength={2} value={f.etablissement} onChange={(e) => setF({ ...f, etablissement: e.target.value, slug: slugDe(e.target.value) })} /></label>
        <label><span className="label">Identifiant dans l'application</span><input className="input montant" required pattern="[a-z0-9][a-z0-9\-]{1,62}" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase() })} /></label>
        <label className="md:col-span-2 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.existante} onChange={(e) => setF({ ...f, existante: e.target.checked })} />
          <span><span className="font-medium">La structure existe déjà dans l’application</span><span className="block text-ink-soft">Créée avant la console ou installée sous licence : on la rattache à ce client et la console reprend son abonnement, sans rien recréer.</span></span></label>
        <label><span className="label">E-mail du responsable</span><input className="input" type="email" required={!f.existante} value={f.email || client?.email || ''} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label><span className="label">Nom du responsable</span><input className="input" value={f.nom || client?.contact || ''} onChange={(e) => setF({ ...f, nom: e.target.value })} /></label>
        <fieldset className="md:col-span-2 grid gap-3 sm:grid-cols-3">
          <label><span className="label">Démarrage</span><select className="input" value={f.statut} onChange={(e) => setF({ ...f, statut: e.target.value })}><option value="ESSAI">Essai gratuit (30 j)</option><option value="ACTIF">Abonnement payé</option></select></label>
          <label><span className="label">Périodicité</span><select className="input" value={f.cycle} disabled={f.statut === 'ESSAI'} onChange={(e) => setF({ ...f, cycle: e.target.value })}><option value="MENSUEL">Mensuelle</option><option value="ANNUEL">Annuelle</option></select></label>
          <label><span className="label">Durée (mois)</span><input className="input montant" type="number" min={1} max={36} disabled={f.statut === 'ESSAI'} value={f.mois} onChange={(e) => setF({ ...f, mois: Number(e.target.value) })} /></label>
        </fieldset>
        {formule && f.statut === 'ACTIF' && <p className="md:col-span-2 text-sm">Montant indicatif : <Montant v={f.cycle === 'ANNUEL' ? formule.prixAnnuel * Math.max(1, Math.round(f.mois / 12)) : formule.prixMensuel * f.mois} className="font-bold" /> FCFA, facturé à part.</p>}
        <fieldset className="md:col-span-2 space-y-3 border-t-2 border-navy-950 pt-4">
          <legend className="font-display text-xl text-navy-950">Identité dans l'application</legend>
          <p className="text-sm text-ink-soft">Ce que verront les utilisateurs de l'établissement : son nom (ci-dessus), son sigle, son logo, sa couleur et ses coordonnées. Modifiable ensuite depuis la page d'accès.</p>
          <ChampsProfil f={{ ...profil, nom: f.etablissement }} setF={(p) => setProfil(p)} sansNom />
        </fieldset>
        {err && <p role="alert" className="md:col-span-2 text-sm text-danger">{err}</p>}
        <div className="md:col-span-2 flex gap-3"><button className="btn-primary" disabled={busy}>{busy ? 'Liaison avec l’application… (jusqu’à une minute)' : f.existante ? 'Rattacher la structure' : 'Créer l’abonnement'}</button><Link to={f.clientId ? `/clients/${f.clientId}` : '/'} className="btn-ghost">Annuler</Link></div>
      </form>
    </div>
  );
}

/* ---------- panneaux sous les formulaires des entités ---------- */

export function PanneauClient({ id }: { id: string; row: Row }) {
  return <div className="flex flex-wrap gap-2"><Link to={`/clients/${id}`} className="btn-primary">Ouvrir la fiche complète</Link><Link to={`/abonnements/nouveau?client=${id}`} className="btn-ghost">Nouvel abonnement</Link></div>;
}

export function PanneauAbonnement({ id, row }: { id: string; row: Row }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Link to={`/clients/${String(row.clientId)}`} className="btn-primary">Fiche client et actions</Link>
      <Link to={`/acces/${id}`} className="btn-ghost">Accès et comptes IBKeys</Link>
    </div>
  );
}

export function PanneauDemande({ id, row }: { id: string; row: Row }) {
  const nav = useNavigate();
  const [err, setErr] = useState<string | null>(null);
  const convertir = async () => {
    try { const r = await api<{ clientId: string }>(`/cs/demandes/${id}/convertir`, { method: 'POST', body: '{}' }); nav(`/clients/${r.clientId}`); } catch (x) { setErr(erreur(x)); }
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {row.clientId ? <Link to={`/clients/${String(row.clientId)}`} className="btn-primary">Voir le client</Link> : <button type="button" className="btn-primary" onClick={() => void convertir()}>Créer le client à partir de la demande</button>}
        {typeof row.telephone === 'string' && <a className="btn-ghost" href={`https://wa.me/${row.telephone.replace(/\D/g, '').replace(/^(6\d{8})$/, '237$1')}`} target="_blank" rel="noreferrer">Écrire sur WhatsApp<ExternalLink className="size-3.5" aria-hidden /></a>}
      </div>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
    </div>
  );
}

export function PanneauLicence({ id, row }: { id: string; row: Row }) {
  const qc = useQueryClient();
  const [cle, setCle] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (row.cle) return <p className="text-sm">Clé attribuée : <span className="montant">{String(row.cle)}</span></p>;
  const generer = async () => {
    try { const r = await api<{ cle: string }>(`/cs/licences/${id}/cle`, { method: 'POST', body: '{}' }); setCle(r.cle); await qc.invalidateQueries({ queryKey: ['e', 'Licence'] }); } catch (x) { setErr(erreur(x)); }
  };
  return cle ? <p className="text-sm">Clé : <span className="montant select-all font-bold">{cle}</span></p> : (
    <div className="space-y-2"><button type="button" className="btn-primary" onClick={() => void generer()}>Générer la clé de licence</button>{err && <p role="alert" className="text-sm text-danger">{err}</p>}</div>
  );
}

export function PanneauCommunication({ id, row }: { id: string; row: Row }) {
  const [r, setR] = useState<{ statut: string; envoyes: number; echecs: number; total: number; liens: { nom: string; lien: string }[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const envoyer = async () => {
    if (!window.confirm('Envoyer ce message maintenant ?')) return;
    setBusy(true); setErr(null);
    try { setR(await api(`/cs/communications/${id}/envoyer`, { method: 'POST', body: '{}' })); } catch (x) { setErr(erreur(x)); } finally { setBusy(false); }
  };
  return (
    <Bloc titre="Envoi">
      {row.statut === 'ENVOYE' && !r ? <p className="text-sm text-ink-soft">Message déjà envoyé.</p> : !r ? (
        <button type="button" className="btn-primary" disabled={busy} onClick={() => void envoyer()}>{busy ? 'Envoi…' : row.canal === 'WHATSAPP' ? 'Préparer les messages WhatsApp' : 'Envoyer'}</button>
      ) : (
        <div className="space-y-3 text-sm">
          <p>{row.canal === 'EMAIL' ? `${r.envoyes} e-mail(s) envoyé(s) sur ${r.total}${r.echecs ? `, ${r.echecs} échec(s)` : ''}.` : `${r.liens.length} message(s) prêt(s) : cliquez sur chaque nom pour l'ouvrir dans WhatsApp.`}</p>
          {r.liens.length > 0 && <ul className="grid gap-1.5 sm:grid-cols-2">{r.liens.map((l) => <li key={l.lien}><a href={l.lien} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">{l.nom}<ExternalLink className="size-3.5" aria-hidden /></a></li>)}</ul>}
        </div>
      )}
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
    </Bloc>
  );
}

export function PanneauFacture({ id, row }: { id: string; row: Row }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn-ghost" onClick={() => void ouvrirPdf(`/cs/factures/${id}/pdf`)}><FileText className="size-4" aria-hidden />Facture PDF</button>
      <Link to={`/clients/${String(row.clientId)}`} className="btn-ghost">Encaisser depuis la fiche client</Link>
    </div>
  );
}

/**
 * Clé de liaison d'une application connectée : réservée à la Direction, chaque affichage est journalisé.
 * Le gérant copie les trois valeurs dans les variables d'environnement de l'hébergeur de l'application.
 */
export function PanneauProduit({ id, row }: { id: string; row: Row }) {
  const [v, setV] = useState<Record<string, string> | null>(null);
  const [copie, setCopie] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const afficher = async () => {
    setErr(null);
    try { const r = await api<{ variables: Record<string, string> }>(`/cs/produits/${id}/liaison`); setV(r.variables); } catch (x) { setErr(erreur(x)); }
  };
  const copier = async (nom: string, valeur: string) => {
    try { await navigator.clipboard.writeText(valeur); setCopie(nom); setTimeout(() => setCopie(null), 2000); } catch { setErr('Copie impossible : sélectionnez la valeur et copiez-la à la main.'); }
  };
  return (
    <div className="space-y-3">
      <h3 className="font-semibold">Clé de liaison</h3>
      <p className="text-sm text-ink-soft">
        À coller dans les variables d'environnement de l'hébergeur de « {String(row.nom ?? row.code ?? '')} » (Vercel, Render…), puis redéployer.
        Réservé à la Direction ; chaque affichage est inscrit au journal. Ne la transmettez jamais par message.
      </p>
      {!v ? (
        <button type="button" className="btn-primary" onClick={() => void afficher()}>Afficher la clé de liaison</button>
      ) : (
        <dl className="space-y-2">
          {Object.entries(v).map(([nom, valeur]) => (
            <div key={nom} className="flex flex-wrap items-center gap-2">
              <dt className="montant w-40 shrink-0 text-sm font-semibold">{nom}</dt>
              <dd className="montant min-w-0 flex-1 select-all break-all rounded border border-line px-2 py-1 text-sm">{valeur}</dd>
              <button type="button" className="btn-ghost" onClick={() => void copier(nom, valeur)}>{copie === nom ? 'Copié' : 'Copier'}</button>
            </div>
          ))}
          <button type="button" className="btn-ghost" onClick={() => setV(null)}>Masquer</button>
        </dl>
      )}
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
    </div>
  );
}
