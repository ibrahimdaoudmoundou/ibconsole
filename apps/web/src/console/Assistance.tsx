/**
 * Assistance (console) : tickets envoyés par les structures depuis leur application ou leur espace client.
 * On voit d'où vient chaque ticket (application, établissement, entreprise cliente), on répond, on annote, on clôt.
 */
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Building2, ExternalLink, Lock, MonitorSmartphone, Package, Send, Video } from 'lucide-react';
import { api } from '../lib/api';
import { Bloc, dateHeure, Entete, erreur, Onglets, useOnglet, Vide } from './commun';

export interface TicketLigne {
  id: string; numero: string; objet: string; statut: string; priorite: string; origine: string | null; produit: string | null; produitCode: string | null;
  etablissement: string | null; etablissementSlug: string | null; client: string | null; clientId: string | null; auteur: string | null; aRepondre: boolean | null; dernierMessage: string | null; createdAt: string;
}
interface Message { id: string; deIbtech: boolean; interne: boolean; auteur: string; texte: string; genre?: string; lien?: string | null; createdAt: string }
interface Detail extends TicketLigne { description: string; auteurEmail: string | null; produitAdresse: string | null; abonnement: string | null; abonnementId: string | null; abonnementStatut: string | null; messages: Message[] }

export const STATUTS_TICKET: Record<string, [string, string]> = {
  OUVERT: ['Nouveau', 'bg-s-assistance text-white'],
  EN_COURS: ['En cours', 'bg-s-catalogue-50 text-s-catalogue'],
  ATTENTE_CLIENT: ['Attente client', 'bg-amber-50 text-ink'],
  RESOLU: ['Résolu', 'bg-teal-50 text-teal-600'],
  FERME: ['Fermé', 'bg-pale text-ink-soft'],
};
const ORIGINES: Record<string, string> = { APPLICATION: 'depuis l’application', ESPACE_CLIENT: 'depuis l’espace client', CONSOLE: 'saisi par IBTech' };

export function PastilleTicket({ s }: { s: string }) {
  const [l, c] = STATUTS_TICKET[s] ?? [s, 'bg-pale text-ink-soft'];
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${c}`}>{l}</span>;
}
const Priorite = ({ p }: { p: string }) => (p === 'NORMALE' ? null : <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${p === 'BLOQUANTE' ? 'bg-danger text-white' : 'bg-amber-50 text-ink'}`}>{p === 'BLOQUANTE' ? 'Bloquant' : 'Haute'}</span>);

export function ListeTickets({ tickets }: { tickets: TicketLigne[] }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-[6px] border border-line bg-surface">
      {tickets.map((t) => (
        <li key={t.id}>
          <Link to={`/assistance/${t.id}`} className="grid gap-2 px-4 py-3 hover:bg-mist md:grid-cols-[1fr_auto] md:items-center">
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 font-semibold">{t.aRepondre && <span className="mr-2 inline-block size-2 rounded-full bg-s-assistance align-middle" aria-label="À répondre" />}{t.objet}</span>
                <Priorite p={t.priorite} />
              </span>
              <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-soft">
                <span className="montant">{t.numero}</span>
                {t.produit && <span className="inline-flex items-center gap-1 font-medium text-s-catalogue"><Package className="size-3" />{t.produit}</span>}
                {t.etablissement && <span className="inline-flex items-center gap-1"><Building2 className="size-3" />{t.etablissement}</span>}
                {t.client && t.client !== t.etablissement && <span>client : {t.client}</span>}
                <span>{t.auteur} · {dateHeure(t.dernierMessage ?? t.createdAt)}</span>
              </span>
            </span>
            <span className="justify-self-start md:justify-self-end"><PastilleTicket s={t.statut} /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Assistance() {
  const { id } = useParams();
  return id ? <FilTicket id={id} /> : <Tickets />;
}

function Tickets() {
  const [onglet, choisir] = useOnglet('a-repondre');
  const [produit, setProduit] = useState('');
  const [recherche, setRecherche] = useState('');
  const statut = { 'a-repondre': 'ACTIFS', actifs: 'ACTIFS', attente: 'ATTENTE_CLIENT', resolus: 'RESOLU', tous: 'TOUS' }[onglet] ?? 'ACTIFS';
  const qs = new URLSearchParams({ statut, ...(onglet === 'a-repondre' ? { aRepondre: '1' } : {}), ...(produit ? { produit } : {}), ...(recherche.trim() ? { recherche: recherche.trim() } : {}) });
  const q = useQuery({ queryKey: ['cs-tickets', qs.toString()], queryFn: () => api<{ tickets: TicketLigne[]; parStatut: Record<string, number> }>(`/cs/tickets?${qs}`) });
  const tous = useQuery({ queryKey: ['cs-tickets', 'compteurs'], queryFn: () => api<{ tickets: TicketLigne[]; parStatut: Record<string, number> }>('/cs/tickets?statut=ACTIFS') });
  const n = tous.data?.parStatut ?? {};
  const aRepondre = tous.data?.tickets.filter((t) => t.aRepondre).length;
  const produits = [...new Map((tous.data?.tickets ?? []).filter((t) => t.produitCode).map((t) => [t.produitCode!, t.produit!])).entries()];
  return (
    <div>
      <Entete surtitre="Assistance" titre="Tickets des structures">
        <p className="mt-2 max-w-3xl text-sm text-ink-soft">Envoyés depuis les applications (menu « Assistance IBTech ») ou l’espace client. Chaque ticket indique l’application, l’établissement et l’entreprise.</p>
      </Entete>
      <Onglets courant={onglet} choisir={choisir} onglets={[
        { cle: 'a-repondre', label: 'À répondre', compte: aRepondre, alerte: !!aRepondre },
        { cle: 'actifs', label: 'Ouverts', compte: (n.OUVERT ?? 0) + (n.EN_COURS ?? 0) + (n.ATTENTE_CLIENT ?? 0) },
        { cle: 'attente', label: 'Attente client', compte: n.ATTENTE_CLIENT ?? 0 },
        { cle: 'resolus', label: 'Résolus' },
        { cle: 'tous', label: 'Tous' },
      ]} />
      <div className="mb-4 flex flex-wrap gap-3">
        <label className="min-w-56 flex-1"><span className="sr-only">Rechercher</span><input className="input" placeholder="Rechercher : objet, n°, établissement, client" value={recherche} onChange={(e) => setRecherche(e.target.value)} /></label>
        <label><span className="sr-only">Application</span>
          <select className="input" value={produit} onChange={(e) => setProduit(e.target.value)}><option value="">Toutes les applications</option>{produits.map(([c, nom]) => <option key={c} value={c}>{nom}</option>)}</select>
        </label>
      </div>
      {q.error ? <p role="alert" className="text-danger">{erreur(q.error)}</p> : !q.data ? <p className="text-ink-soft">…</p> : q.data.tickets.length ? <ListeTickets tickets={q.data.tickets} /> : <Vide>{onglet === 'a-repondre' ? 'Aucun ticket n’attend de réponse.' : 'Aucun ticket.'}</Vide>}
    </div>
  );
}

function FilTicket({ id }: { id: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['cs-ticket', id], queryFn: () => api<Detail>(`/cs/tickets/${id}`), refetchInterval: 30_000 });
  const outils = useQuery({ queryKey: ['cs-outils'], queryFn: () => api<{ appel: boolean; priseEnMain: boolean }>('/cs/assistance/outils'), staleTime: 300_000 });
  const [invitation, setInvitation] = useState<string | null>(null);
  const [texte, setTexte] = useState('');
  const [interne, setInterne] = useState(false);
  const [statutApres, setStatutApres] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const rafraichir = () => Promise.all([qc.invalidateQueries({ queryKey: ['cs-ticket', id] }), qc.invalidateQueries({ queryKey: ['cs-tickets'] }), qc.invalidateQueries({ queryKey: ['cs-notifications'] })]);

  async function envoyer(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      await api(`/cs/tickets/${id}/messages`, { method: 'POST', body: JSON.stringify({ texte, interne, ...(statutApres ? { statut: statutApres } : {}) }) });
      setTexte(''); setStatutApres('');
      await rafraichir();
    } catch (x) { setErr(erreur(x)); } finally { setBusy(false); }
  }
  async function inviter(genre: 'appel' | 'prise-en-main') {
    setErr(null); setInvitation(genre);
    try {
      const r = await api<{ lien: string }>(`/cs/tickets/${id}/${genre}`, { method: 'POST' });
      await rafraichir();
      if (genre === 'appel') window.open(r.lien, '_blank', 'noopener');
    } catch (x) { setErr(erreur(x)); } finally { setInvitation(null); }
  }
  async function changer(corps: Record<string, string>) {
    setErr(null);
    try { await api(`/cs/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(corps) }); await rafraichir(); } catch (x) { setErr(erreur(x)); }
  }

  if (q.error) return <p role="alert" className="text-danger">{erreur(q.error)}</p>;
  if (!q.data) return <p className="text-ink-soft">Ouverture du ticket…</p>;
  const t = q.data;
  return (
    <div>
      <Link to="/assistance" className="mb-3 inline-flex items-center gap-1 text-sm text-ink-soft hover:text-navy-950"><ArrowLeft className="size-4" />Tous les tickets</Link>
      <Entete surtitre={`${t.numero} · ${ORIGINES[t.origine ?? ''] ?? ''}`} titre={t.objet} actions={<PastilleTicket s={t.statut} />} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-6">
          <ol className="space-y-3">
            {t.messages.map((m) => (
              <li key={m.id} className={`rounded-[6px] border p-4 ${m.interne ? 'border-dashed border-amber bg-amber-50' : m.deIbtech ? 'border-[var(--section)] bg-[var(--section-50)]' : 'border-line bg-surface'} ${m.deIbtech ? 'md:ml-10' : 'md:mr-10'}`}>
                <p className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                  <span className="font-semibold text-navy-950">{m.auteur}</span>
                  {m.deIbtech && <span className="rounded-full bg-surface px-1.5 font-medium">IBTech</span>}
                  {m.interne && <span className="inline-flex items-center gap-1 font-semibold text-ink"><Lock className="size-3" />note interne</span>}
                  <span>{dateHeure(m.createdAt)}</span>
                </p>
                <p className="mt-2 text-sm whitespace-pre-wrap">{m.texte}</p>
                {m.lien && (
                  <a href={m.lien} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-[6px] border border-[var(--section)] bg-surface px-3 py-1.5 text-sm font-semibold text-[var(--section)] hover:bg-[var(--section-50)]">
                    {m.genre === 'APPEL' ? <Video className="size-4" /> : <MonitorSmartphone className="size-4" />}{m.genre === 'APPEL' ? 'Ouvrir l’appel' : 'Lien de l’agent envoyé'}
                  </a>
                )}
              </li>
            ))}
          </ol>
          {t.statut !== 'FERME' && (
            <form onSubmit={envoyer} className="space-y-3 rounded-[6px] border border-line bg-surface p-4">
              <div className="flex gap-1" role="radiogroup" aria-label="Type de message">
                {[[false, 'Répondre au client'], [true, 'Note interne']].map(([v, l]) => (
                  <button key={String(v)} type="button" role="radio" aria-checked={interne === v} onClick={() => setInterne(v as boolean)}
                    className={`rounded-[6px] px-3 py-1.5 text-sm ${interne === v ? 'bg-[var(--section-50)] font-semibold text-[var(--section)]' : 'text-ink-soft hover:bg-pale'}`}>{l as string}</button>
                ))}
              </div>
              <label className="block"><span className="sr-only">Message</span>
                <textarea className="input min-h-32" required value={texte} onChange={(e) => setTexte(e.target.value)} placeholder={interne ? 'Visible seulement par l’équipe IBTech' : `Réponse visible dans ${t.produit ?? 'l’application'}, chez ${t.etablissement ?? 'le client'}`} />
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-sm"><span className="mr-2 text-ink-soft">Puis passer en</span>
                  <select className="input inline-block w-auto py-1.5" value={statutApres} onChange={(e) => setStatutApres(e.target.value)}>
                    <option value="">{interne ? 'En cours (par défaut)' : 'Attente client (par défaut)'}</option>
                    <option value="RESOLU">Résolu</option><option value="FERME">Fermé</option>
                  </select>
                </label>
                <button className="btn-primary ml-auto" disabled={busy}><Send className="size-4" />{busy ? 'Envoi…' : interne ? 'Ajouter la note' : 'Envoyer la réponse'}</button>
              </div>
              {err && <p role="alert" className="text-sm text-danger">{err}</p>}
            </form>
          )}
        </div>

        <aside className="space-y-6">
          <Bloc titre="Provenance">
            <dl className="space-y-2.5 text-sm">
              <div><dt className="text-xs text-ink-soft">Application</dt><dd className="flex items-center gap-1.5 font-medium"><Package className="size-4 text-s-catalogue" />{t.produit ?? '—'}{t.produitAdresse && <a href={t.produitAdresse} target="_blank" rel="noreferrer" aria-label={`Ouvrir ${t.produit}`}><ExternalLink className="size-3.5" /></a>}</dd></div>
              <div><dt className="text-xs text-ink-soft">Établissement (locataire)</dt><dd className="font-medium">{t.etablissement ?? '—'}{t.etablissementSlug && <span className="montant block text-xs text-ink-soft">{t.etablissementSlug}</span>}</dd></div>
              <div><dt className="text-xs text-ink-soft">Entreprise cliente</dt><dd>{t.clientId ? <Link to={`/clients/${t.clientId}`} className="font-medium underline">{t.client}</Link> : <span className="text-ink-soft">non rattachée (structure créée hors console)</span>}</dd></div>
              {t.abonnementId && <div><dt className="text-xs text-ink-soft">Abonnement</dt><dd><Link to={`/acces/${t.abonnementId}`} className="underline">{t.abonnement}</Link> · {t.abonnementStatut?.toLowerCase()}</dd></div>}
              <div><dt className="text-xs text-ink-soft">Signalé par</dt><dd>{t.auteur}{t.auteurEmail && <a href={`mailto:${t.auteurEmail}`} className="block text-xs underline">{t.auteurEmail}</a>}</dd></div>
            </dl>
          </Bloc>
          <Bloc titre="Assister en direct">
            <div className="space-y-2 text-sm">
              <button type="button" className="btn-ghost w-full justify-start" disabled={!outils.data?.appel || !!invitation || t.statut === 'FERME'} onClick={() => void inviter('appel')}>
                <Video className="size-4" />{invitation === 'appel' ? 'Invitation…' : 'Appel et partage d’écran'}
              </button>
              <button type="button" className="btn-ghost w-full justify-start" disabled={!outils.data?.priseEnMain || !!invitation || t.statut === 'FERME'} onClick={() => void inviter('prise-en-main')}>
                <MonitorSmartphone className="size-4" />{invitation === 'prise-en-main' ? 'Invitation…' : 'Prise en main à distance'}
              </button>
              {outils.data && (!outils.data.appel || !outils.data.priseEnMain) && (
                <p className="text-xs text-ink-soft">
                  {!outils.data.appel && 'Appels : disponibles dès l’installation de Jitsi Meet sur le serveur IBTech. '}
                  {!outils.data.priseEnMain && 'Prise en main : disponible dès l’installation de MeshCentral.'}
                </p>
              )}
              <p className="text-xs text-ink-soft">Le client reçoit le lien dans le fil et par e-mail ; rien ne se fait sans son accord.</p>
            </div>
          </Bloc>
          <Bloc titre="Suivi">
            <div className="space-y-3 text-sm">
              <label className="block"><span className="label">Statut</span>
                <select className="input" value={t.statut} onChange={(e) => void changer({ statut: e.target.value })}>{Object.entries(STATUTS_TICKET).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
              </label>
              <label className="block"><span className="label">Priorité</span>
                <select className="input" value={t.priorite} onChange={(e) => void changer({ priorite: e.target.value })}><option value="NORMALE">Normale</option><option value="HAUTE">Haute</option><option value="BLOQUANTE">Bloquante</option></select>
              </label>
            </div>
          </Bloc>
        </aside>
      </div>
    </div>
  );
}
