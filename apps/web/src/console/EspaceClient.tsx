/**
 * Espace client IBTech (comptes IBKeys sans rôle dans IBTech) :
 *   /essai  démarrer un essai gratuit d'une application (crée l'établissement dans le produit)
 *   /compte abonnements, renouvellement, paiement MTN MoMo / Orange Money, factures, licences, assistance
 */
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ExternalLink, FileText, LogOut } from 'lucide-react';
import { api, ouvrirPdf } from '../lib/api';
import { logout } from '../lib/auth';
import { Logo } from '../components/ui';
import { Bloc, date, dateHeure, ecart, Entete, erreur, fcfa, jourDouala, Montant, Tampon, Vide } from './commun';

export interface FormuleCat { code: string; nom: string; prixMensuel: number; prixAnnuel: number; utilisateursMax: number | null; details?: string[] }
export interface ProduitCat { code: string; nom: string; secteur: string | null; accroche: string | null; adresse: string | null; statut: string; abonnementEnLigne: boolean; licence: number; maintenanceAnnuelle: number; essaiJours: number; formules: FormuleCat[] }
interface AbonnementClient { id: string; numero: string; etablissement: string; slug: string; statut: string; cycle: string; fin: string; produit: string; produitCode: string; adresse: string | null; formule: string; formuleCode: string; prixMensuel: number; prixAnnuel: number; clientId: string }
interface FactureClient { id: string; numero: string; objet: string; montant: number; statut: string; echeance: string | null; payeeLe: string | null; createdAt: string; abonnementId: string | null }
interface Compte {
  utilisateur: { nom: string; email: string };
  clients: { id: string; nom: string; telephone: string | null; email: string | null; ville: string | null }[];
  abonnements: AbonnementClient[];
  factures: FactureClient[];
  licences: { id: string; numero: string; produit: string; cle: string | null; statut?: string; maintenanceFin?: string | null }[];
  tickets: { id: string; numero: string; objet: string; statut: string; createdAt: string }[];
  catalogue: ProduitCat[];
}

const useCompte = () => useQuery({ queryKey: ['compte'], queryFn: () => api<Compte>('/compte') });

/** Écran des comptes sans structure IBTech : un en-tête simple, puis l'essai ou le compte. */
export function EspaceClient() {
  const { pathname } = useLocation();
  return (
    <div className="min-h-dvh bg-mist text-ink">
      <header className="border-b-2 border-navy-950 bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 md:px-8">
          <Link to="/compte" aria-label="Mon espace IBTech"><Logo /></Link>
          <nav aria-label="Espace client" className="flex items-center gap-1 text-sm">
            <Link to="/compte" className={`px-3 py-2 ${pathname.startsWith('/compte') || pathname === '/' ? 'font-semibold underline decoration-2 underline-offset-4' : 'text-ink-soft'}`}>Mon compte</Link>
            <Link to="/essai" className={`px-3 py-2 ${pathname.startsWith('/essai') ? 'font-semibold underline decoration-2 underline-offset-4' : 'text-ink-soft'}`}>Nouvel essai</Link>
            <button type="button" onClick={() => void logout()} className="btn-ghost ml-2 px-3 py-1.5"><LogOut className="size-4" aria-hidden />Quitter</button>
          </nav>
        </div>
      </header>
      <main id="contenu" className="mx-auto max-w-5xl px-4 py-10 md:px-8">{pathname.startsWith('/essai') ? <Essai /> : <MonCompte />}</main>
    </div>
  );
}

const slugDe = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

export function Essai() {
  const [sp] = useSearchParams();
  const c = useCompte();
  const qc = useQueryClient();
  const [f, setF] = useState({ produit: sp.get('produit') ?? '', formule: sp.get('formule') ?? 'PRO', etablissement: '', slug: '', ville: '', telephone: '' });
  const [slugTouche, setSlugTouche] = useState(false);
  const [etat, setEtat] = useState<'saisie' | 'envoi'>('saisie');
  const [err, setErr] = useState<string | null>(null);
  const [fait, setFait] = useState<{ nom: string; adresse: string | null; fin: string } | null>(null);
  const produits = useMemo(() => (c.data?.catalogue ?? []).filter((p) => p.statut === 'EN_LIGNE' && p.abonnementEnLigne), [c.data]);
  const produit = produits.find((p) => p.code === f.produit);
  useEffect(() => { if (c.data?.clients[0] && !f.telephone) setF((x) => ({ ...x, telephone: c.data!.clients[0]!.telephone ?? '', ville: c.data!.clients[0]!.ville ?? '' })); }, [c.data]); // eslint-disable-line react-hooks/exhaustive-deps

  async function envoyer(e: FormEvent) {
    e.preventDefault();
    setErr(null); setEtat('envoi');
    try {
      const r = await api<{ abonnement: { fin: string }; produit: { nom: string; adresse: string | null } }>('/compte/essai', { method: 'POST', body: JSON.stringify({ produit: f.produit, formule: f.formule, etablissement: f.etablissement, slug: f.slug, ville: f.ville || null, telephone: f.telephone }) });
      setFait({ nom: r.produit.nom, adresse: r.produit.adresse, fin: r.abonnement.fin });
      void qc.invalidateQueries({ queryKey: ['compte'] });
    } catch (x) { setErr(erreur(x)); } finally { setEtat('saisie'); }
  }

  if (fait) {
    return (
      <div className="space-y-6">
        <Entete surtitre="Essai ouvert" titre={`${f.etablissement} est prêt dans ${fait.nom}`}>
          <p className="mt-2 max-w-2xl text-ink-soft">Essai gratuit jusqu'au {date(fait.fin, true)}. Connectez-vous à {fait.nom} avec le même compte IBKeys : vous y êtes responsable de l'établissement et pouvez inviter votre équipe.</p>
        </Entete>
        <div className="flex flex-wrap gap-3">
          {fait.adresse && <a href={fait.adresse} className="btn-primary">Ouvrir {fait.nom} <ArrowRight className="size-4" /></a>}
          <Link to="/compte" className="btn-ghost">Voir mon compte</Link>
        </div>
      </div>
    );
  }
  if (c.error) return <p role="alert" className="text-danger">{erreur(c.error)}</p>;
  if (!c.data) return <p className="text-ink-soft">Chargement du catalogue…</p>;
  return (
    <div className="space-y-8">
      <Entete surtitre="Essai gratuit" titre="Démarrer une application">
        <p className="mt-2 max-w-2xl text-ink-soft">{produit?.essaiJours ?? 30} jours gratuits, sans engagement. À la fin de l'essai, vos données restent : vous choisissez une formule et payez par MTN MoMo ou Orange Money.</p>
      </Entete>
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
        <div><label className="label" htmlFor="e-nom">Nom de l'établissement</label><input id="e-nom" className="input" required minLength={2} autoComplete="organization" value={f.etablissement} onChange={(e) => setF({ ...f, etablissement: e.target.value, slug: slugTouche ? f.slug : slugDe(e.target.value) })} /></div>
        <div><label className="label" htmlFor="e-slug">Identifiant</label><input id="e-slug" className="input montant" required pattern="[a-z0-9][a-z0-9\-]{1,62}" value={f.slug} onChange={(e) => { setSlugTouche(true); setF({ ...f, slug: e.target.value.toLowerCase() }); }} /><p className="mt-1 text-xs text-ink-soft">Minuscules, chiffres et tirets. Il identifie votre établissement dans l'application.</p></div>
        <div><label className="label" htmlFor="e-tel">Téléphone (WhatsApp)</label><input id="e-tel" className="input" required type="tel" inputMode="tel" autoComplete="tel" placeholder="6XX XX XX XX" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} /></div>
        <div><label className="label" htmlFor="e-ville">Ville</label><input id="e-ville" className="input" autoComplete="address-level2" value={f.ville} onChange={(e) => setF({ ...f, ville: e.target.value })} /></div>
        {err && <p role="alert" className="text-sm text-danger md:col-span-2">{err}</p>}
        <div className="md:col-span-2">
          <button className="btn-primary" disabled={etat === 'envoi' || !produit}>{etat === 'envoi' ? `Création dans ${produit?.nom ?? "l'application"}… (jusqu'à une minute)` : 'Ouvrir mon essai'}</button>
        </div>
      </form>
    </div>
  );
}

function MonCompte() {
  const c = useCompte();
  if (c.error) return <p role="alert" className="text-danger">{erreur(c.error)}</p>;
  if (!c.data) return <p className="text-ink-soft">Ouverture de votre compte…</p>;
  const { utilisateur, clients, abonnements, factures, licences, tickets, catalogue } = c.data;
  const aPayer = factures.filter((x) => x.statut === 'EMISE');
  if (!clients.length) {
    return (
      <div className="space-y-8">
        <Entete surtitre={utilisateur.email} titre={`Bienvenue${utilisateur.nom ? `, ${utilisateur.nom.split(' ')[0]}` : ''}`}>
          <p className="mt-2 max-w-2xl text-ink-soft">Aucune entreprise n'est encore rattachée à ce compte. Démarrez un essai gratuit, ou demandez à IBTech de rattacher votre entreprise si vous êtes déjà client.</p>
        </Entete>
        <div className="flex flex-wrap gap-3"><Link to="/essai" className="btn-primary">Démarrer un essai gratuit</Link><a href="/demande?type=CONTACT" className="btn-ghost">Contacter IBTech</a></div>
      </div>
    );
  }
  return (
    <div className="space-y-12">
      <Entete surtitre={clients.map((x) => x.nom).join(' · ')} titre="Mon compte IBTech" actions={<Link to="/essai" className="btn-ghost">Essayer une autre application</Link>}>
        <p className="mt-2 text-sm text-ink-soft">Connecté en tant que {utilisateur.email}</p>
      </Entete>

      {aPayer.length > 0 && (
        <Bloc titre="À régler">
          <div className="space-y-4">{aPayer.map((f) => <Reglement key={f.id} f={f} />)}</div>
        </Bloc>
      )}

      <Bloc titre={`Mes applications (${abonnements.length})`}>
        {abonnements.length ? <div className="space-y-4">{abonnements.map((a) => <AbonnementCarte key={a.id} a={a} formules={catalogue.find((p) => p.code === a.produitCode)?.formules ?? []} />)}</div> : <Vide>Aucune application.</Vide>}
      </Bloc>

      <Bloc titre="Factures">
        {factures.length ? (
          <table className="w-full text-sm">
            <thead><tr className="border-b border-navy-950"><th className="colonne py-2 text-left">N°</th><th className="colonne py-2 text-left">Objet</th><th className="colonne py-2 text-right">FCFA</th><th className="colonne py-2 text-left">État</th><th className="colonne py-2"><span className="sr-only">PDF</span></th></tr></thead>
            <tbody>{factures.map((f) => (
              <tr key={f.id} className="regle">
                <td className="montant py-2.5">{f.numero}</td><td className="py-2.5">{f.objet}</td><td className="py-2.5 text-right"><Montant v={f.montant} /></td>
                <td className="py-2.5"><Tampon s={f.statut} />{f.payeeLe && <span className="ml-2 text-xs text-ink-soft">le {date(f.payeeLe)}</span>}</td>
                <td className="py-2.5 text-right"><button type="button" className="inline-flex items-center gap-1 underline" onClick={() => void ouvrirPdf(`/compte/factures/${f.id}/pdf`)}><FileText className="size-3.5" aria-hidden />PDF</button></td>
              </tr>
            ))}</tbody>
          </table>
        ) : <Vide>Aucune facture pour l'instant : l'essai est gratuit.</Vide>}
      </Bloc>

      {licences.length > 0 && (
        <Bloc titre="Licences (installation chez vous)">
          <ul className="divide-y divide-regle text-sm">{licences.map((l) => <li key={l.id} className="flex flex-wrap justify-between gap-2 py-2.5"><span><span className="font-semibold">{l.produit}</span> · <span className="montant">{l.numero}</span></span><span className="montant text-ink-soft">{l.cle ?? 'clé en préparation'}</span></li>)}</ul>
        </Bloc>
      )}

      <Assistance clients={clients} tickets={tickets} />
    </div>
  );
}

function AbonnementCarte({ a, formules }: { a: AbonnementClient; formules: FormuleCat[] }) {
  const qc = useQueryClient();
  const [ouvert, setOuvert] = useState(false);
  const [cycle, setCycle] = useState<'MENSUEL' | 'ANNUEL'>(a.cycle === 'ANNUEL' ? 'ANNUEL' : 'MENSUEL');
  const [formule, setFormule] = useState(a.formuleCode);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const reste = ecart(jourDouala(), a.fin);
  const choisie = formules.find((f) => f.code === formule);
  const montant = choisie ? (cycle === 'ANNUEL' ? choisie.prixAnnuel : choisie.prixMensuel) : null;

  async function facturer(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      await api(`/compte/abonnements/${a.id}/renouveler`, { method: 'POST', body: JSON.stringify({ cycle, formule }) });
      setOuvert(false);
      await qc.invalidateQueries({ queryKey: ['compte'] });
    } catch (x) { setErr(erreur(x)); } finally { setBusy(false); }
  }

  return (
    <article className="border-2 border-navy-950 bg-surface">
      <div className="flex flex-wrap items-start justify-between gap-4 p-4">
        <div className="min-w-0">
          <p className="colonne">{a.produit} · {a.numero}</p>
          <h3 className="mt-1 font-display text-2xl text-navy-950">{a.etablissement}</h3>
          <p className="mt-1 text-sm text-ink-soft">Formule {a.formule} · {a.cycle === 'ANNUEL' ? 'annuelle' : 'mensuelle'} · jusqu'au {date(a.fin, true)}{a.statut !== 'RESILIE' && reste >= 0 && reste <= 14 ? ` (${reste} j)` : ''}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <Tampon s={a.statut} />
          {a.adresse && <a href={a.adresse} className="inline-flex items-center gap-1 text-sm underline">Ouvrir {a.produit}<ExternalLink className="size-3.5" aria-hidden /></a>}
        </div>
      </div>
      {a.statut !== 'RESILIE' && (
        <div className="border-t border-regle px-4 py-3">
          {!ouvert ? (
            <button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={() => setOuvert(true)}>{a.statut === 'ESSAI' ? 'Choisir une formule et payer' : 'Renouveler'}</button>
          ) : (
            <form onSubmit={facturer} className="flex flex-wrap items-end gap-3 text-sm">
              <label><span className="label">Formule</span><select className="input py-1.5" value={formule} onChange={(e) => setFormule(e.target.value)}>{formules.map((f) => <option key={f.code} value={f.code}>{f.nom}{f.utilisateursMax ? ` · ${f.utilisateursMax} utilisateurs` : ' · illimité'}</option>)}</select></label>
              <label><span className="label">Période</span><select className="input py-1.5" value={cycle} onChange={(e) => setCycle(e.target.value as 'MENSUEL' | 'ANNUEL')}><option value="MENSUEL">1 mois</option><option value="ANNUEL">12 mois (2 offerts)</option></select></label>
              <p className="pb-2">Montant <Montant v={montant} className="font-bold" /> FCFA</p>
              <button className="btn-primary" disabled={busy}>Établir la facture</button>
              <button type="button" className="btn-ghost" onClick={() => setOuvert(false)}>Annuler</button>
              {err && <p role="alert" className="w-full text-danger">{err}</p>}
            </form>
          )}
        </div>
      )}
    </article>
  );
}

/** Paiement d'une facture par Mobile Money, avec suivi de la validation sur le téléphone. */
function Reglement({ f }: { f: FactureClient }) {
  const qc = useQueryClient();
  const [methode, setMethode] = useState<'MTN_MOMO' | 'ORANGE_MONEY'>('MTN_MOMO');
  const [tel, setTel] = useState('');
  const [paiement, setPaiement] = useState<string | null>(null);
  const [etat, setEtat] = useState<'saisie' | 'envoi' | 'attente' | 'echec'>('saisie');
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!paiement) return;
    let tours = 0;
    const t = window.setInterval(async () => {
      tours += 1;
      try {
        const r = await api<{ statut: string; motif?: string }>(`/compte/paiements/${paiement}`);
        if (r.statut === 'REUSSI') { window.clearInterval(t); await qc.invalidateQueries({ queryKey: ['compte'] }); return; }
        if (r.statut !== 'EN_ATTENTE') { window.clearInterval(t); setEtat('echec'); setMsg(r.motif ?? 'Paiement refusé ou annulé sur le téléphone.'); setPaiement(null); }
      } catch { /* on réessaie au tour suivant */ }
      if (tours >= 45) { window.clearInterval(t); setEtat('echec'); setMsg('Pas de confirmation après 3 minutes. Si votre compte a été débité, la facture sera marquée payée automatiquement.'); setPaiement(null); }
    }, 4000);
    return () => window.clearInterval(t);
  }, [paiement, qc]);

  async function payer(e: FormEvent) {
    e.preventDefault();
    setEtat('envoi'); setMsg(null);
    try {
      const r = await api<{ paiementId: string }>(`/compte/factures/${f.id}/payer`, { method: 'POST', body: JSON.stringify({ methode, telephone: tel }) });
      setPaiement(r.paiementId); setEtat('attente');
    } catch (x) { setEtat('echec'); setMsg(erreur(x)); }
  }

  return (
    <div className="border-2 border-navy-950 bg-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p><span className="montant">{f.numero}</span> · {f.objet}</p>
        <p className="font-display text-2xl text-navy-950"><span className="total-double montant">{fcfa(f.montant)}</span></p>
      </div>
      {f.echeance && <p className="text-sm text-ink-soft">À régler avant le {date(f.echeance, true)}</p>}
      {etat === 'attente' ? (
        <p role="status" className="mt-4 border-2 border-teal bg-teal-50 px-3 py-2 text-sm">Validez le paiement sur votre téléphone ({methode === 'MTN_MOMO' ? 'MTN MoMo' : 'Orange Money'}) en saisissant votre code secret. Cette page se met à jour toute seule.</p>
      ) : (
        <form onSubmit={payer} className="mt-4 flex flex-wrap items-end gap-3 text-sm">
          <fieldset className="flex gap-2"><legend className="label">Payer avec</legend>
            {([['MTN_MOMO', 'MTN MoMo'], ['ORANGE_MONEY', 'Orange Money']] as const).map(([v, l]) => (
              <label key={v} className={`flex cursor-pointer items-center gap-2 border-2 px-3 py-2 ${methode === v ? 'border-navy-950' : 'border-regle'}`}><input type="radio" name={`m-${f.id}`} checked={methode === v} onChange={() => setMethode(v)} />{l}</label>
            ))}
          </fieldset>
          <label><span className="label">Numéro à débiter</span><input className="input py-2" required type="tel" inputMode="tel" autoComplete="tel" placeholder="6XX XX XX XX" value={tel} onChange={(e) => setTel(e.target.value)} /></label>
          <button className="btn-primary" disabled={etat === 'envoi'}>{etat === 'envoi' ? 'Envoi de la demande…' : `Payer ${fcfa(f.montant)}`}</button>
          <button type="button" className="inline-flex items-center gap-1 pb-2 underline" onClick={() => void ouvrirPdf(`/compte/factures/${f.id}/pdf`)}><FileText className="size-3.5" aria-hidden />Facture PDF</button>
          {msg && <p role="alert" className="w-full text-danger">{msg}</p>}
          <p className="w-full text-xs text-ink-soft">Virement ou espèces : contactez IBTech, la facture sera validée à réception.</p>
        </form>
      )}
    </div>
  );
}

function Assistance({ clients, tickets }: { clients: Compte['clients']; tickets: Compte['tickets'] }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ clientId: clients[0]!.id, objet: '', description: '', priorite: 'NORMALE' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function envoyer(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      await api('/compte/tickets', { method: 'POST', body: JSON.stringify(f) });
      setF({ ...f, objet: '', description: '' });
      await qc.invalidateQueries({ queryKey: ['compte'] });
    } catch (x) { setErr(erreur(x)); } finally { setBusy(false); }
  }
  return (
    <Bloc titre="Assistance">
      <div className="grid gap-8 lg:grid-cols-2">
        <form onSubmit={envoyer} className="space-y-3 text-sm">
          {clients.length > 1 && <label className="block"><span className="label">Entreprise</span><select className="input" value={f.clientId} onChange={(e) => setF({ ...f, clientId: e.target.value })}>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>}
          <label className="block"><span className="label">Objet</span><input className="input" required minLength={3} value={f.objet} onChange={(e) => setF({ ...f, objet: e.target.value })} /></label>
          <label className="block"><span className="label">Description</span><textarea className="input min-h-24" required minLength={5} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
          <label className="block"><span className="label">Urgence</span><select className="input" value={f.priorite} onChange={(e) => setF({ ...f, priorite: e.target.value })}><option value="NORMALE">Normale</option><option value="HAUTE">Haute</option><option value="BLOQUANTE">Bloquante : nous ne pouvons plus travailler</option></select></label>
          {err && <p role="alert" className="text-danger">{err}</p>}
          <button className="btn-ghost" disabled={busy}>Envoyer la demande</button>
        </form>
        <div>
          {tickets.length ? <ul className="divide-y divide-regle text-sm">{tickets.map((t) => <li key={t.id} className="flex justify-between gap-3 py-2.5"><span><span className="montant">{t.numero}</span> · {t.objet}<span className="block text-xs text-ink-soft">{dateHeure(t.createdAt)}</span></span><Tampon s={t.statut} /></li>)}</ul> : <Vide>Aucune demande d'assistance.</Vide>}
        </div>
      </div>
    </Bloc>
  );
}
