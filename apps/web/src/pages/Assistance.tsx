/**
 * Assistance IBTech : la structure trouve une réponse dans l'aide, ou écrit à IBTech (ticket), suit la réponse
 * et répond dans le fil. IBTech peut y proposer un appel (partage d'écran) ou une assistance à distance.
 * Les tickets et les articles vivent dans IBTech Console ; l'API du produit les relaie (/api/assistance).
 */
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, BookOpen, LifeBuoy, MonitorSmartphone, PhoneCall, Search, Send, Video } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useSession } from '../lib/session';
import { marquerVu } from '../components/Assistance';
import { Empty, ErrorBox, PageHeader } from '../components/ui';

interface Ticket { id: string; numero: string; objet: string; description: string; priorite: string; statut: string; auteur: string | null; createdAt: string; dernierMessage: string | null; enAttenteDeVous: boolean }
interface Message { id: string; deIbtech: boolean; auteur: string; texte: string; genre?: string; lien?: string | null; createdAt: string }
interface ArticleResume { id: string; titre: string; resume: string | null; categorie: string }
interface Article extends ArticleResume { contenu: string; misAJour: string }

const STATUTS: Record<string, [string, string]> = {
  OUVERT: ['Envoyé', 'Sent'], EN_COURS: ['En cours', 'In progress'], ATTENTE_CLIENT: ['Réponse reçue', 'Reply received'], RESOLU: ['Résolu', 'Solved'], FERME: ['Fermé', 'Closed'],
};
const PRIORITES: Record<string, [string, string]> = { NORMALE: ['Normale', 'Normal'], HAUTE: ['Haute', 'High'], BLOQUANTE: ['Bloquante : nous ne pouvons plus travailler', 'Blocking: we cannot work'] };
const CATEGORIES: Record<string, [string, string]> = { DEMARRAGE: ['Bien démarrer', 'Getting started'], COMPTE: ['Compte et équipe', 'Account and team'], UTILISATION: ['Utilisation', 'Using the app'], FACTURATION: ['Abonnement', 'Subscription'], DEPANNAGE: ['Dépannage', 'Troubleshooting'] };
const quand = (d: string | null, en: boolean) => (d ? new Date(d).toLocaleString(en ? 'en-GB' : 'fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Douala' }) : '');
const erreur = (e: unknown) => (e instanceof ApiError ? (e.details?.map((d) => d.message).join(' · ') || e.message) : String(e));

/** Valeur retardée (évite une requête à chaque frappe). */
function useRetarde<T>(v: T, ms = 350) {
  const [r, setR] = useState(v);
  useEffect(() => { const t = setTimeout(() => setR(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return r;
}

function Statut({ s, en }: { s: string; en: boolean }) {
  const ton = s === 'ATTENTE_CLIENT' ? 'bg-amber-100 text-amber-900' : s === 'RESOLU' || s === 'FERME' ? 'bg-mist text-ink-soft' : 'bg-teal-50 text-teal-900';
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${ton}`}>{STATUTS[s]?.[en ? 1 : 0] ?? s}</span>;
}

export function Assistance() {
  const { id } = useParams();
  if (id === 'aide') return <AideComplete />;
  return id ? <FilTicket id={id} /> : <ListeTickets />;
}

/** Liste d'articles (résultats de recherche ou suggestions). */
function ListeArticles({ articles, en }: { articles: ArticleResume[]; en: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {articles.map((a) => (
        <li key={a.id}>
          <Link to={`/assistance/aide/${a.id}`} className="flex items-start gap-3 px-4 py-3 hover:bg-mist">
            <BookOpen className="mt-0.5 size-4 shrink-0 text-ink-soft" />
            <span className="min-w-0"><span className="font-medium">{a.titre}</span>{a.resume && <span className="block text-sm text-ink-soft">{a.resume}</span>}
              <span className="text-xs text-ink-soft">{CATEGORIES[a.categorie]?.[en ? 1 : 0] ?? a.categorie}</span></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Recherche dans l'aide, en haut de la page Assistance. */
function RechercheAide({ en }: { en: boolean }) {
  const { org } = useSession();
  const [texte, setTexte] = useState('');
  const q = useRetarde(texte.trim());
  const r = useQuery({ queryKey: ['aide', org?.slug, q], queryFn: () => api<ArticleResume[]>(`/assistance/articles${q ? `?q=${encodeURIComponent(q)}` : ''}`), retry: false });
  const liste = (r.data ?? []).slice(0, q ? 8 : 5);
  return (
    <section className="card mb-8 max-w-3xl overflow-hidden" aria-labelledby="aide-titre">
      <div className="p-4 pb-3">
        <h2 id="aide-titre" className="font-semibold">{en ? 'Find an answer' : 'Trouver une réponse'}</h2>
        <label className="relative mt-2 block">
          <span className="sr-only">{en ? 'Search the help' : 'Chercher dans l’aide'}</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" />
          <input type="search" className="input pl-9" value={texte} onChange={(e) => setTexte(e.target.value)} placeholder={en ? 'e.g. logo, invite a colleague, PDF' : 'Ex. logo, inviter un collègue, PDF'} />
        </label>
      </div>
      {r.error ? null : !r.data ? <p className="px-4 pb-4 text-sm text-ink-soft">…</p> : !liste.length ? (
        <p className="px-4 pb-4 text-sm text-ink-soft">{en ? 'No article matches. Write to IBTech below.' : 'Aucun article ne correspond. Écrivez à IBTech ci-dessous.'}</p>
      ) : (
        <>
          <ListeArticles articles={liste} en={en} />
          {!q && <Link to="/assistance/aide" className="block border-t border-line px-4 py-2.5 text-sm font-medium hover:bg-mist">{en ? 'All help articles' : 'Tous les articles d’aide'}</Link>}
        </>
      )}
    </section>
  );
}

function ListeTickets() {
  const { i18n } = useTranslation();
  const en = i18n.language === 'en';
  const { org } = useSession();
  const nav = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['assistance', org?.slug], queryFn: () => api<Ticket[]>('/assistance'), refetchInterval: 30_000 });
  const [f, setF] = useState({ objet: '', description: '', priorite: 'NORMALE' });
  const [ouvert, setOuvert] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Avant d'envoyer : des articles répondent peut-être déjà à la question
  const sujet = useRetarde(f.objet.trim(), 500);
  const suggestions = useQuery({ queryKey: ['aide', org?.slug, sujet], queryFn: () => api<ArticleResume[]>(`/assistance/articles?q=${encodeURIComponent(sujet)}`), enabled: ouvert && sujet.length >= 4, retry: false });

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
      <PageHeader title={en ? 'IBTech support' : 'Assistance IBTech'} subtitle={en ? `Find an answer, or write to IBTech about ${org?.nom}.` : `Trouvez une réponse, ou écrivez à IBTech au sujet de ${org?.nom}.`}
        actions={!ouvert && <button className="btn-primary" onClick={() => setOuvert(true)}><LifeBuoy className="size-4" />{en ? 'New request' : 'Nouvelle demande'}</button>} />
      {!ouvert && <RechercheAide en={en} />}
      {ouvert && (
        <form onSubmit={envoyer} className="card mb-8 max-w-3xl space-y-4 p-5">
          <div><label className="label" htmlFor="a-objet">{en ? 'Subject' : 'Objet'}</label><input id="a-objet" className="input" required minLength={3} maxLength={200} value={f.objet} onChange={(e) => setF({ ...f, objet: e.target.value })} /></div>
          {!!suggestions.data?.length && (
            <div className="rounded-xl border border-line bg-mist/50" aria-live="polite">
              <p className="px-4 pt-3 text-sm font-semibold">{en ? 'These articles may already answer your question' : 'Ces articles répondent peut-être à votre question'}</p>
              <ListeArticles articles={suggestions.data.slice(0, 3)} en={en} />
            </div>
          )}
          <div><label className="label" htmlFor="a-desc">{en ? 'What happens? What did you expect?' : 'Que se passe-t-il ? Qu’attendiez-vous ?'}</label><textarea id="a-desc" className="input min-h-32" required minLength={5} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
          <div><label className="label" htmlFor="a-prio">{en ? 'Urgency' : 'Urgence'}</label><select id="a-prio" className="input" value={f.priorite} onChange={(e) => setF({ ...f, priorite: e.target.value })}>{Object.entries(PRIORITES).map(([k, v]) => <option key={k} value={k}>{v[en ? 1 : 0]}</option>)}</select></div>
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
          <div className="flex gap-3"><button className="btn-primary" disabled={busy}><Send className="size-4" />{busy ? (en ? 'Sending…' : 'Envoi…') : en ? 'Send to IBTech' : 'Envoyer à IBTech'}</button><button type="button" className="btn-ghost" onClick={() => setOuvert(false)}>{en ? 'Cancel' : 'Annuler'}</button></div>
        </form>
      )}
      <h2 className="mb-3 font-semibold">{en ? 'Your requests' : 'Vos demandes'}</h2>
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

/** Tous les articles, par catégorie. */
function AideComplete() {
  const { i18n } = useTranslation();
  const en = i18n.language === 'en';
  const { org } = useSession();
  const r = useQuery({ queryKey: ['aide', org?.slug, ''], queryFn: () => api<ArticleResume[]>('/assistance/articles') });
  return (
    <>
      <Link to="/assistance" className="mb-4 inline-flex items-center gap-1 text-sm text-ink-soft hover:text-navy-950"><ArrowLeft className="size-4" />{en ? 'Support' : 'Assistance'}</Link>
      <PageHeader title={en ? 'Help articles' : 'Articles d’aide'} subtitle={en ? 'Answers prepared by IBTech.' : 'Les réponses préparées par IBTech.'} />
      {r.error ? <ErrorBox error={r.error} /> : !r.data ? <p className="text-ink-soft">…</p> : (
        <div className="max-w-3xl space-y-6">
          {Object.keys(CATEGORIES).filter((c) => r.data.some((a) => a.categorie === c)).map((c) => (
            <section key={c} className="card overflow-hidden">
              <h2 className="border-b border-line px-4 py-3 font-semibold">{CATEGORIES[c]![en ? 1 : 0]}</h2>
              <ListeArticles articles={r.data.filter((a) => a.categorie === c)} en={en} />
            </section>
          ))}
        </div>
      )}
    </>
  );
}

/** Un article d'aide (route /assistance/aide/:article). */
export function ArticleAide() {
  const { article } = useParams();
  const { i18n } = useTranslation();
  const en = i18n.language === 'en';
  const { org } = useSession();
  const r = useQuery({ queryKey: ['aide-article', org?.slug, article], queryFn: () => api<Article>(`/assistance/articles/${article}`) });
  return (
    <>
      <Link to="/assistance/aide" className="mb-4 inline-flex items-center gap-1 text-sm text-ink-soft hover:text-navy-950"><ArrowLeft className="size-4" />{en ? 'Help articles' : 'Articles d’aide'}</Link>
      {r.error ? <ErrorBox error={r.error} /> : !r.data ? <p className="text-ink-soft">…</p> : (
        <article className="max-w-3xl">
          <PageHeader title={r.data.titre} subtitle={r.data.resume ?? undefined} />
          <div className="card p-5 leading-relaxed whitespace-pre-wrap">{r.data.contenu}</div>
          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
            <span className="text-ink-soft">{en ? 'Not solved?' : 'Pas résolu ?'}</span>
            <Link to="/assistance" className="btn-ghost"><LifeBuoy className="size-4" />{en ? 'Write to IBTech' : 'Écrire à IBTech'}</Link>
          </div>
        </article>
      )}
    </>
  );
}

/** Invitation d'IBTech dans le fil : appel ou assistance à distance. */
function Invitation({ m, en }: { m: Message; en: boolean }) {
  if (!m.lien) return null;
  const appel = m.genre === 'APPEL';
  return (
    <div className="mt-3 rounded-xl border border-teal-200 bg-white p-3">
      <a href={m.lien} target="_blank" rel="noreferrer" className="btn-primary">
        {appel ? <Video className="size-4" /> : <MonitorSmartphone className="size-4" />}
        {appel ? (en ? 'Join the call' : 'Rejoindre l’appel') : (en ? 'Allow remote help' : 'Autoriser l’assistance à distance')}
      </a>
      <p className="mt-2 text-xs text-ink-soft">
        {appel
          ? (en ? 'Opens in your browser. Allow the microphone, and the camera or screen sharing if you wish.' : 'S’ouvre dans votre navigateur. Autorisez le micro, et si vous le souhaitez la caméra ou le partage d’écran.')
          : (en ? 'You install the IBTech agent and accept each session. You can stop it at any time.' : 'Vous installez l’agent IBTech et acceptez chaque session. Vous pouvez l’arrêter à tout moment.')}
      </p>
    </div>
  );
}

function FilTicket({ id }: { id: string }) {
  const { i18n } = useTranslation();
  const en = i18n.language === 'en';
  const { org } = useSession();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['assistance', 'ticket', id], queryFn: () => api<Ticket & { messages: Message[] }>(`/assistance/${id}`), refetchInterval: 20_000 });
  const [texte, setTexte] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // La réponse affichée est « vue » : la pastille et l'alerte disparaissent
  useEffect(() => { if (q.data) marquerVu(org?.slug, q.data.id, q.data.dernierMessage); }, [q.data, org?.slug]);

  async function envoyerTexte(t: string) {
    setBusy(true); setErr(null);
    try {
      await api(`/assistance/${id}/messages`, { method: 'POST', body: JSON.stringify({ texte: t }) });
      setTexte('');
      await qc.invalidateQueries({ queryKey: ['assistance'] });
    } catch (x) { setErr(erreur(x)); } finally { setBusy(false); }
  }
  function repondre(e: FormEvent) { e.preventDefault(); void envoyerTexte(texte); }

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
            <Invitation m={m} en={en} />
          </li>
        ))}
      </ol>
      {t.statut === 'FERME' ? <p className="mt-6 text-sm text-ink-soft">{en ? 'This request is closed. Open a new one if needed.' : 'Cette demande est fermée. Ouvrez-en une nouvelle si besoin.'}</p> : (
        <form onSubmit={repondre} className="mt-6 max-w-3xl space-y-3">
          <label className="label" htmlFor="a-rep">{en ? 'Your reply' : 'Votre réponse'}</label>
          <textarea id="a-rep" className="input min-h-28" required value={texte} onChange={(e) => setTexte(e.target.value)} />
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
          <div className="flex flex-wrap gap-3">
            <button className="btn-primary" disabled={busy}><Send className="size-4" />{busy ? (en ? 'Sending…' : 'Envoi…') : en ? 'Send' : 'Envoyer'}</button>
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => void envoyerTexte(en ? 'Could IBTech call me, with screen sharing if needed?' : 'IBTech peut-il m’appeler, avec partage d’écran si besoin ?')}>
              <PhoneCall className="size-4" />{en ? 'Ask for a call' : 'Demander un appel'}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
