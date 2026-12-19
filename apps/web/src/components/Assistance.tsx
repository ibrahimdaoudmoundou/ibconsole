/**
 * Veille de l'assistance IBTech : sans recharger la page, la structure voit qu'IBTech a répondu.
 *  - pastille sur le lien « Assistance IBTech » (demandes qui attendent sa réponse) ;
 *  - message discret en bas de l'écran à chaque nouvelle réponse (une seule fois par réponse) ;
 *  - compteur dans le titre de l'onglet du navigateur.
 * Les tickets vivent dans IBTech Console ; on interroge /api/assistance toutes les minutes.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { LifeBuoy, X } from 'lucide-react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';

export interface TicketResume { id: string; numero: string; objet: string; statut: string; dernierMessage: string | null; enAttenteDeVous: boolean }

const cleVu = (slug: string) => `assistance.vu.${slug}`;
function lireVus(slug: string): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(cleVu(slug)) ?? '{}') as Record<string, string>; } catch { return {}; }
}
/** À appeler à l'ouverture d'un ticket : la réponse affichée est « vue ». */
export function marquerVu(slug: string | undefined, id: string, dernierMessage: string | null) {
  if (!slug || !dernierMessage) return;
  try {
    const vus = lireVus(slug);
    if (vus[id] === dernierMessage) return;
    vus[id] = dernierMessage;
    localStorage.setItem(cleVu(slug), JSON.stringify(vus));
    window.dispatchEvent(new Event('assistance-vu'));
  } catch { /* stockage indisponible : la veille reste fonctionnelle, sans mémoire */ }
}

/** Tickets de la structure, rafraîchis toutes les minutes (silencieux si l'assistance n'est pas reliée). */
export function useVeilleAssistance() {
  const { org } = useSession();
  const q = useQuery({
    queryKey: ['assistance', org?.slug],
    queryFn: () => api<TicketResume[]>('/assistance'),
    enabled: !!org,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    retry: false,
  });
  const [tic, setTic] = useState(0);
  useEffect(() => {
    const f = () => setTic((n) => n + 1);
    window.addEventListener('assistance-vu', f);
    window.addEventListener('storage', f);
    return () => { window.removeEventListener('assistance-vu', f); window.removeEventListener('storage', f); };
  }, []);
  return useMemo(() => {
    const tickets = Array.isArray(q.data) ? q.data : [];
    const vus = org ? lireVus(org.slug) : {};
    const enAttente = tickets.filter((t) => t.enAttenteDeVous);
    const nouveaux = enAttente.filter((t) => t.dernierMessage && vus[t.id] !== t.dernierMessage);
    return { enAttente: enAttente.length, nouveaux };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data, org?.slug, tic]);
}

/** Pastille à côté du lien « Assistance IBTech ». */
export function PastilleAssistance() {
  const { t } = useTranslation();
  const { enAttente } = useVeilleAssistance();
  if (!enAttente) return null;
  return (
    <span className="ml-auto inline-grid min-w-5 place-items-center rounded-full bg-amber-400 px-1.5 text-[11px] leading-5 font-bold text-navy-950" aria-label={t('assistance.enAttente', { count: enAttente })}>
      {enAttente}
    </span>
  );
}

/** Message en bas de l'écran quand IBTech vient de répondre. */
export function AlerteAssistance() {
  const { t } = useTranslation();
  const { org } = useSession();
  const location = useLocation();
  const { nouveaux, enAttente } = useVeilleAssistance();
  const [fermes, setFermes] = useState<Record<string, string>>({});

  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, '');
    document.title = enAttente ? `(${enAttente}) ${base}` : base;
  }, [enAttente, location.pathname]);

  const visibles = nouveaux.filter((x) => fermes[x.id] !== x.dernierMessage && location.pathname !== `/assistance/${x.id}`);
  const premier = visibles[0];
  if (!premier) return null;
  const fermer = () => { setFermes({ ...fermes, [premier.id]: premier.dernierMessage ?? '' }); marquerVu(org?.slug, premier.id, premier.dernierMessage); };
  return (
    <div role="status" aria-live="polite" className="fixed right-4 bottom-4 z-40 w-[min(92vw,380px)] rounded-2xl border border-line bg-white p-4 shadow-2xl">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-900"><LifeBuoy className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{t('assistance.reponseRecue')}</p>
          <p className="truncate text-sm text-ink-soft">{premier.numero} · {premier.objet}</p>
          <Link to={`/assistance/${premier.id}`} onClick={fermer} className="mt-2 inline-block text-sm font-semibold underline">{t('assistance.lire')}{visibles.length > 1 ? ` (+${visibles.length - 1})` : ''}</Link>
        </div>
        <button type="button" className="rounded-lg p-1 text-ink-soft hover:bg-mist" aria-label={t('assistance.fermer')} onClick={fermer}><X className="size-4" /></button>
      </div>
    </div>
  );
}
