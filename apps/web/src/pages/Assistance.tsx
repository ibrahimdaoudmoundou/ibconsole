/**
 * Assistance IBTech : la structure écrit à IBTech (ticket), suit la réponse et répond dans le fil.
 * Les tickets vivent dans IBTech Console ; l'API du produit les relaie (/api/assistance).
 */
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, LifeBuoy, Send } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useSession } from '../lib/session';
import { Empty, ErrorBox, PageHeader } from '../components/ui';

interface Ticket { id: string; numero: string; objet: string; description: string; priorite: string; statut: string; auteur: string | null; createdAt: string; dernierMessage: string | null; enAttenteDeVous: boolean }
interface Message { id: string; deIbtech: boolean; auteur: string; texte: string; createdAt: string }

const STATUTS: Record<string, [string, string]> = {
  OUVERT: ['Envoyé', 'Sent'], EN_COURS: ['En cours', 'In progress'], ATTENTE_CLIENT: ['Réponse reçue', 'Reply received'], RESOLU: ['Résolu', 'Solved'], FERME: ['Fermé', 'Closed'],
};
const PRIORITES: Record<string, [string, string]> = { NORMALE: ['Normale', 'Normal'], HAUTE: ['Haute', 'High'], BLOQUANTE: ['Bloquante : nous ne pouvons plus travailler', 'Blocking: we cannot work'] };
const quand = (d: string | null, en: boolean) => (d ? new Date(d).toLocaleString(en ? 'en-GB' : 'fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Douala' }) : '');
const erreur = (e: unknown) => (e instanceof ApiError ? (e.details?.map((d) => d.message).join(' · ') || e.message) : String(e));

function Statut({ s, en }: { s: string; en: boolean }) {
  const ton = s === 'ATTENTE_CLIENT' ? 'bg-amber-100 text-amber-900' : s === 'RESOLU' || s === 'FERME' ? 'bg-mist text-ink-soft' : 'bg-teal-50 text-teal-900';
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${ton}`}>{STATUTS[s]?.[en ? 1 : 0] ?? s}</span>;
}

export function Assistance() {
  const { id } = useParams();
  return id ? <FilTicket id={id} /> : <ListeTickets />;
}

function ListeTickets() {
  const { i18n } = useTranslation();
  const en = i18n.language === 'en';
  const { org } = useSession();
  const nav = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['assistance', org?.slug], queryFn: () => api<Ticket[]>('/assistance') });
  const [f, setF] = useState({ objet: '', description: '', priorite: 'NORMALE' });
  const [ouvert, setOuvert] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function envoyer(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const t = await api<Ticket>('/assistance', { method: 'POST', body: JSON.stringify(f) });
      await qc.invalidateQueries({ queryKey: ['assistance'] });
      nav(`/assistance/${t.id}`);
    } catch (x) { setErr(erreur(x)); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title={en ? 'IBTech support' : 'Assistance IBTech'} subtitle={en ? `Write to IBTech about ${org?.nom}: questions, problems, requests.` : `Écrivez à IBTech au sujet de ${org?.nom} : question, problème, demande d’évolution.`}
        actions={!ouvert && <button className="btn-primary" onClick={() => setOuvert(true)}><LifeBuoy className="size-4" />{en ? 'New request' : 'Nouvelle demande'}</button>} />
      {ouvert && (
        <form onSubmit={envoyer} className="card mb-8 max-w-3xl space-y-4 p-5">
          <div><label className="label" htmlFor="a-objet">{en ? 'Subject' : 'Objet'}</label><input id="a-objet" className="input" required minLength={3} maxLength={200} value={f.objet} onChange={(e) => setF({ ...f, objet: e.target.value })} /></div>
          <div><label className="label" htmlFor="a-desc">{en ? 'What happens? What did you expect?' : 'Que se passe-t-il ? Qu’attendiez-vous ?'}</label><textarea id="a-desc" className="input min-h-32" required minLength={5} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
          <div><label className="label" htmlFor="a-prio">{en ? 'Urgency' : 'Urgence'}</label><select id="a-prio" className="input" value={f.priorite} onChange={(e) => setF({ ...f, priorite: e.target.value })}>{Object.entries(PRIORITES).map(([k, v]) => <option key={k} value={k}>{v[en ? 1 : 0]}</option>)}</select></div>
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
          <div className="flex gap-3"><button className="btn-primary" disabled={busy}><Send className="size-4" />{busy ? (en ? 'Sending…' : 'Envoi…') : en ? 'Send to IBTech' : 'Envoyer à IBTech'}</button><button type="button" className="btn-ghost" onClick={() => setOuvert(false)}>{en ? 'Cancel' : 'Annuler'}</button></div>
        </form>
      )}
      {q.error ? <ErrorBox error={q.error} /> : !q.data ? <p className="text-ink-soft">…</p> : !q.data.length ? (
        <Empty>{en ? 'No request yet. IBTech answers here, usually within the working day.' : 'Aucune demande pour l’instant. IBTech vous répond ici, en général dans la journée ouvrée.'}</Empty>
      ) : (
        <ul className="card divide-y divide-line">
          {q.data.map((t) => (
            <li key={t.id}>
              <Link to={`/assistance/${t.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-mist">
                <span className="min-w-0"><span className="font-semibold">{t.objet}</span><span className="block text-xs text-ink-soft">{t.numero} · {t.auteur} · {quand(t.dernierMessage ?? t.createdAt, en)}</span></span>
                <Statut s={t.statut} en={en} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function FilTicket({ id }: { id: string }) {
  const { i18n } = useTranslation();
  const en = i18n.language === 'en';
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['assistance', 'ticket', id], queryFn: () => api<Ticket & { messages: Message[] }>(`/assistance/${id}`) });
  const [texte, setTexte] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function repondre(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      await api(`/assistance/${id}/messages`, { method: 'POST', body: JSON.stringify({ texte }) });
      setTexte('');
      await qc.invalidateQueries({ queryKey: ['assistance'] });
    } catch (x) { setErr(erreur(x)); } finally { setBusy(false); }
  }

  if (q.error) return <ErrorBox error={q.error} />;
  if (!q.data) return <p className="text-ink-soft">…</p>;
  const t = q.data;
  return (
    <>
      <Link to="/assistance" className="mb-4 inline-flex items-center gap-1 text-sm text-ink-soft hover:text-navy-950"><ArrowLeft className="size-4" />{en ? 'All requests' : 'Toutes les demandes'}</Link>
      <PageHeader title={t.objet} subtitle={`${t.numero} · ${PRIORITES[t.priorite]?.[en ? 1 : 0] ?? t.priorite}`} actions={<Statut s={t.statut} en={en} />} />
      <ol className="max-w-3xl space-y-3">
        {t.messages.map((m) => (
          <li key={m.id} className={`card p-4 ${m.deIbtech ? 'bg-teal-50/60' : ''}`}>
            <p className="text-xs text-ink-soft"><span className="font-semibold text-navy-950">{m.auteur}</span> · {quand(m.createdAt, en)}</p>
            <p className="mt-2 whitespace-pre-wrap">{m.texte}</p>
          </li>
        ))}
      </ol>
      {t.statut === 'FERME' ? <p className="mt-6 text-sm text-ink-soft">{en ? 'This request is closed. Open a new one if needed.' : 'Cette demande est fermée. Ouvrez-en une nouvelle si besoin.'}</p> : (
        <form onSubmit={repondre} className="mt-6 max-w-3xl space-y-3">
          <label className="label" htmlFor="a-rep">{en ? 'Your reply' : 'Votre réponse'}</label>
          <textarea id="a-rep" className="input min-h-28" required value={texte} onChange={(e) => setTexte(e.target.value)} />
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
          <button className="btn-primary" disabled={busy}><Send className="size-4" />{busy ? (en ? 'Sending…' : 'Envoi…') : en ? 'Send' : 'Envoyer'}</button>
        </form>
      )}
    </>
  );
}
