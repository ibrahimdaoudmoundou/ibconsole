/**
 * Coquille de la console, à la manière de GitLab : barre du haut (cloche, compte), menu latéral clair
 * regroupé par familles repliables, et une teinte par famille (menu, onglets, en-tête) sur le même papier.
 */
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Bell, BookOpen, Boxes, Building2, ChevronDown, ChevronsLeft, ChevronsRight, CircleUser, CreditCard, FileText, Gauge, Inbox, KeyRound,
  LifeBuoy, LogOut, Mail, Menu, Package, Plus, ReceiptText, ScrollText, Tags, UserRound, Users, X,
} from 'lucide-react';
import { api } from '../lib/api';
import { logout, userName } from '../lib/auth';
import { useSession } from '../lib/session';
import { Embleme } from '../components/Structure';
import { dateHeure } from './commun';

interface Lien { to: string; label: string; icone: ComponentType<{ className?: string }>; fin?: boolean; compte?: 'tickets' | 'demandes' }
export interface Section { cle: string; label: string; icone: ComponentType<{ className?: string }>; liens: Lien[]; prefixes: string[] }

export const SECTIONS: Section[] = [
  { cle: 'pilotage', label: 'Pilotage', icone: Gauge, prefixes: ['/$', '/pilotage'], liens: [{ to: '/', label: 'Tableau de bord', icone: Gauge, fin: true }] },
  { cle: 'ventes', label: 'Clients et ventes', icone: Building2, prefixes: ['/clients', '/acces', '/abonnements', '/e/Client', '/e/Abonnement', '/e/Facture', '/e/Paiement'], liens: [
    { to: '/e/Client', label: 'Clients', icone: Building2 },
    { to: '/e/Abonnement', label: 'Abonnements', icone: Boxes },
    { to: '/abonnements/nouveau', label: 'Nouvel abonnement', icone: Plus },
    { to: '/e/Facture', label: 'Factures', icone: ReceiptText },
    { to: '/e/Paiement', label: 'Paiements', icone: CreditCard },
  ] },
  { cle: 'commercial', label: 'Commercial', icone: Inbox, prefixes: ['/e/Demande', '/e/Communication'], liens: [
    { to: '/e/Demande', label: 'Demandes', icone: Inbox, compte: 'demandes' },
    { to: '/e/Communication', label: 'Communications', icone: Mail },
  ] },
  { cle: 'catalogue', label: 'Catalogue', icone: Package, prefixes: ['/e/Produit', '/e/Formule', '/e/Licence'], liens: [
    { to: '/e/Produit', label: 'Applications', icone: Package },
    { to: '/e/Formule', label: 'Formules et prix', icone: Tags },
    { to: '/e/Licence', label: 'Licences', icone: FileText },
  ] },
  { cle: 'assistance', label: 'Assistance', icone: LifeBuoy, prefixes: ['/assistance', '/e/Ticket', '/e/Article'], liens: [
    { to: '/assistance', label: 'Tickets', icone: LifeBuoy, compte: 'tickets' },
    { to: '/e/Article', label: 'Articles d’aide', icone: BookOpen },
  ] },
  { cle: 'identites', label: 'Identités IBKeys', icone: KeyRound, prefixes: ['/identites'], liens: [
    { to: '/identites', label: 'Applications et comptes', icone: KeyRound },
  ] },
  { cle: 'admin', label: 'Administration', icone: Users, prefixes: ['/equipe', '/structure', '/docs'], liens: [
    { to: '/equipe', label: 'Équipe IBTech', icone: Users },
    { to: '/structure', label: 'Ma structure', icone: Building2 },
    { to: '/docs', label: 'Documentation', icone: BookOpen },
  ] },
];

export const sectionDe = (chemin: string) =>
  SECTIONS.find((s) => s.prefixes.some((p) => (p.endsWith('$') ? chemin === p.slice(0, -1) : chemin.startsWith(p)))) ?? SECTIONS[0]!;

interface Notifs { total: number; tickets: number; demandes: number; echeances: number; items: { type: 'ticket' | 'demande' | 'echeance'; id: string; titre: string; detail: string | null; date: string | null; lien: string; urgent: boolean }[] }
const useNotifs = () => useQuery({ queryKey: ['cs-notifications'], queryFn: () => api<Notifs>('/cs/notifications'), refetchInterval: 60_000 });

/** Fenêtre de confirmation accessible (Échap ferme, focus sur l'action sûre). */
export function Confirmation({ titre, texte, action, danger = false, onConfirmer, onAnnuler }: { titre: string; texte: string; action: string; danger?: boolean; onConfirmer: () => void; onAnnuler: () => void }) {
  const annuler = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    annuler.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onAnnuler(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onAnnuler]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-navy-950/40" onClick={onAnnuler} />
      <div role="alertdialog" aria-modal="true" aria-labelledby="conf-titre" aria-describedby="conf-texte" className="relative w-full max-w-sm rounded-[6px] border border-line bg-surface p-5 shadow-xl">
        <h2 id="conf-titre" className="font-display text-xl text-navy-950">{titre}</h2>
        <p id="conf-texte" className="mt-2 text-sm text-ink-soft">{texte}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button ref={annuler} type="button" className="btn-ghost px-3 py-1.5" onClick={onAnnuler}>Annuler</button>
          <button type="button" className={`px-3 py-1.5 ${danger ? 'btn-danger-plein' : 'btn-primary'} inline-flex items-center rounded-[2px] font-semibold`} onClick={onConfirmer}>{action}</button>
        </div>
      </div>
    </div>
  );
}

function useClicDehors(ouvert: boolean, fermer: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) fermer(); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') fermer(); };
    document.addEventListener('mousedown', f); window.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', f); window.removeEventListener('keydown', k); };
  }, [ouvert, fermer]);
  return ref;
}

function Cloche() {
  const n = useNotifs();
  const [ouvert, setOuvert] = useState(false);
  const ref = useClicDehors(ouvert, () => setOuvert(false));
  const total = n.data?.total ?? 0;
  const ICONES = { ticket: LifeBuoy, demande: Inbox, echeance: ScrollText };
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={`Notifications${total ? ` (${total})` : ''}`} aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}
        className="relative grid size-9 place-items-center rounded-[6px] text-ink hover:bg-pale">
        <Bell className="size-5" />
        {total > 0 && <span className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-bold leading-5 text-white">{total > 9 ? '9+' : total}</span>}
      </button>
      {ouvert && (
        <div className="absolute right-0 top-11 z-40 w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-[6px] border border-line bg-surface shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <p className="font-semibold">Notifications</p>
            <p className="text-xs text-ink-soft">{n.data ? `${n.data.tickets} ticket(s) · ${n.data.demandes} demande(s) · ${n.data.echeances} échéance(s)` : '…'}</p>
          </div>
          <ul className="max-h-96 divide-y divide-line overflow-y-auto">
            {n.data?.items.map((i) => {
              const I = ICONES[i.type];
              return (
                <li key={`${i.type}-${i.id}`}>
                  <Link to={i.lien} onClick={() => setOuvert(false)} className="flex gap-3 px-4 py-3 hover:bg-mist">
                    <span className={`grid size-8 shrink-0 place-items-center rounded-[6px] text-white ${i.type === 'ticket' ? 'bg-s-assistance' : i.type === 'demande' ? 'bg-s-commercial' : 'bg-s-ventes'}`}><I className="size-4" /></span>
                    <span className="min-w-0 text-sm">
                      <span className="block truncate font-medium">{i.urgent && <span className="mr-1 text-danger">●</span>}{i.titre}</span>
                      <span className="block truncate text-xs text-ink-soft">{[i.detail, i.date && (i.date.length > 10 ? dateHeure(i.date) : i.date)].filter(Boolean).join(' · ')}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
            {n.data && !n.data.items.length && <li className="px-4 py-6 text-center text-sm text-ink-soft">Rien en attente.</li>}
          </ul>
          <Link to="/assistance" onClick={() => setOuvert(false)} className="block border-t border-line px-4 py-2.5 text-center text-sm font-medium text-s-assistance hover:bg-mist">Ouvrir l’assistance</Link>
        </div>
      )}
    </div>
  );
}

function MenuCompte() {
  const { me, org } = useSession();
  const [ouvert, setOuvert] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  const ref = useClicDehors(ouvert, () => setOuvert(false));
  const nom = userName() || me.user.name || 'Mon compte';
  const initiales = nom.split(/\s+/).map((m) => m[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={ouvert} aria-label="Mon compte" onClick={() => setOuvert(!ouvert)} className="flex items-center gap-2 rounded-[6px] py-1 pr-2 pl-1 hover:bg-pale">
        <span className="grid size-8 place-items-center rounded-full bg-s-identites text-xs font-bold text-white">{initiales || <UserRound className="size-4" />}</span>
        <span className="hidden max-w-36 truncate text-sm font-medium md:block">{nom}</span>
        <ChevronDown className="size-4 text-ink-soft" />
      </button>
      {ouvert && (
        <div className="absolute right-0 top-11 z-40 w-64 overflow-hidden rounded-[6px] border border-line bg-surface shadow-xl">
          <div className="border-b border-line px-4 py-3">
            <p className="truncate font-semibold">{nom}</p>
            <p className="truncate text-xs text-ink-soft">{me.user.email}</p>
            {org && <p className="mt-1 text-xs"><span className="rounded-full bg-pale px-2 py-0.5 font-medium">{org.role}</span> · {org.nom}</p>}
          </div>
          <a href="https://ibkeys.ibtech.click/realms/ibkeys/account/" target="_blank" rel="noreferrer" className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-mist"><CircleUser className="size-4" />Mon compte IBKeys</a>
          <button type="button" onClick={() => { setOuvert(false); setConfirmer(true); }} className="flex w-full items-center gap-2 border-t border-line px-4 py-2.5 text-left text-sm text-danger hover:bg-mist"><LogOut className="size-4" />Se déconnecter</button>
        </div>
      )}
      {confirmer && (
        <Confirmation titre="Se déconnecter ?" texte="Votre session IBTech Console sera fermée sur cet appareil. Les autres applications IBTech ouvertes vous demanderont aussi de vous reconnecter." action="Se déconnecter" danger
          onAnnuler={() => setConfirmer(false)} onConfirmer={() => void logout()} />
      )}
    </div>
  );
}

function MenuLateral({ reduit, onNavigate }: { reduit: boolean; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const courante = sectionDe(pathname);
  const n = useNotifs();
  // Menu sobre : seule la famille de la page courante est dépliée, plus celles que l'on ouvre soi-même
  const [ouvertes, setOuvertes] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('console.menu.ouvertes') ?? '[]') as string[]; } catch { return []; } });
  const basculer = (cle: string) => setOuvertes((f) => { const x = f.includes(cle) ? f.filter((y) => y !== cle) : [...f, cle]; try { localStorage.setItem('console.menu.ouvertes', JSON.stringify(x)); } catch { /* stockage indisponible */ } return x; });
  return (
    <nav aria-label="Menu de la console" className="flex-1 overflow-y-auto px-2 py-3">
      {SECTIONS.map((s) => {
        const ouverte = reduit || ouvertes.includes(s.cle) || s.cle === courante.cle;
        const I = s.icone;
        return (
          <div key={s.cle} className="mb-1" style={{ ['--s' as string]: `var(--color-s-${s.cle})`, ['--s50' as string]: `var(--color-s-${s.cle}-50)` }}>
            {!reduit && (
              <button type="button" onClick={() => basculer(s.cle)} aria-expanded={ouverte} className="flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-xs font-semibold tracking-wide text-ink-soft uppercase hover:bg-surface/70">
                <span className="grid size-5 place-items-center rounded-[4px] bg-[var(--s)] text-white"><I className="size-3" /></span>
                <span className="flex-1 text-left">{s.label}</span>
                <ChevronDown className={`size-3.5 transition-transform ${ouverte ? '' : '-rotate-90'}`} />
              </button>
            )}
            {ouverte && (
              <ul className={reduit ? 'space-y-1' : 'mt-0.5 space-y-px pl-2'}>
                {s.liens.map((l) => {
                  const L = l.icone;
                  const c = l.compte === 'tickets' ? n.data?.tickets : l.compte === 'demandes' ? n.data?.demandes : 0;
                  return (
                    <li key={l.to}>
                      <NavLink to={l.to} end={l.fin} onClick={onNavigate} title={reduit ? l.label : undefined}
                        className={({ isActive }) => `relative flex items-center gap-2.5 rounded-[6px] px-2.5 py-1.5 text-sm ${isActive ? 'bg-surface font-semibold text-navy-950 shadow-[inset_3px_0_0_var(--s)]' : 'text-ink hover:bg-surface/70'} ${reduit ? 'justify-center' : ''}`}>
                        <L className="size-4 shrink-0 text-[var(--s)]" />
                        {!reduit && <span className="flex-1 truncate">{l.label}</span>}
                        {!!c && <span className={`rounded-full bg-[var(--s)] px-1.5 text-[11px] font-bold leading-5 text-white ${reduit ? 'absolute -top-1 -right-1' : ''}`}>{c}</span>}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}

export function Coquille({ children }: { children: ReactNode }) {
  const { org } = useSession();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const [reduit, setReduit] = useState(() => { try { return localStorage.getItem('console.reduit') === '1'; } catch { return false; } });
  const [mobile, setMobile] = useState(false);
  const section = sectionDe(pathname);
  useEffect(() => { setMobile(false); }, [pathname]);
  const basculer = () => setReduit((r) => { try { localStorage.setItem('console.reduit', r ? '0' : '1'); } catch { /* */ } return !r; });
  const S = section.icone;
  return (
    <div className="min-h-dvh bg-mist" style={{ ['--section' as string]: `var(--color-s-${section.cle})`, ['--section-50' as string]: `var(--color-s-${section.cle}-50)` }}>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-surface px-3 md:px-4">
        <button type="button" className="grid size-9 place-items-center rounded-[6px] hover:bg-pale lg:hidden" aria-label="Ouvrir le menu" onClick={() => setMobile(true)}><Menu className="size-5" /></button>
        <Link to="/" className="flex items-center gap-2.5" aria-label="IBTech Console, tableau de bord">
          <img src="/favicon.svg" alt="" className="size-8" />
          <span className="hidden font-display text-lg text-navy-950 sm:block">IBTech <span className="text-ink-soft">Console</span></span>
        </Link>
        <span className="hidden items-center gap-2 text-sm text-ink-soft md:flex">
          <span aria-hidden>/</span>
          <span className="flex items-center gap-1.5 font-medium text-[var(--section)]"><S className="size-4" />{section.label}</span>
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          <button type="button" onClick={() => nav('/abonnements/nouveau')} className="hidden items-center gap-1.5 rounded-[6px] border border-line px-2.5 py-1.5 text-sm hover:bg-pale sm:flex"><Plus className="size-4" />Abonnement</button>
          <Cloche />
          <MenuCompte />
        </div>
      </header>

      <div className={`lg:grid ${reduit ? 'lg:grid-cols-[64px_1fr]' : 'lg:grid-cols-[256px_1fr]'}`}>
        <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] flex-col border-r border-line bg-pale lg:flex">
          {org && !reduit && <div className="flex items-center gap-2.5 border-b border-line px-4 py-3"><Embleme org={org} taille="sm" /><span className="min-w-0"><span className="block truncate text-sm font-semibold">{org.nom}</span><span className="block text-xs text-ink-soft">{org.role}</span></span></div>}
          <MenuLateral reduit={reduit} />
          <button type="button" onClick={basculer} className="flex items-center gap-2 border-t border-line px-4 py-2.5 text-sm text-ink-soft hover:bg-surface/70" aria-label={reduit ? 'Déplier le menu' : 'Replier le menu'}>
            {reduit ? <ChevronsRight className="mx-auto size-4" /> : <><ChevronsLeft className="size-4" />Replier le menu</>}
          </button>
        </aside>
        <main id="contenu" className="min-w-0 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      {mobile && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/40" onClick={() => setMobile(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[85%] max-w-xs flex-col bg-pale shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-3"><span className="font-display text-lg">IBTech Console</span><button type="button" aria-label="Fermer le menu" onClick={() => setMobile(false)} className="rounded-[6px] p-1.5 hover:bg-surface"><X className="size-5" /></button></div>
            <MenuLateral reduit={false} onNavigate={() => setMobile(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
