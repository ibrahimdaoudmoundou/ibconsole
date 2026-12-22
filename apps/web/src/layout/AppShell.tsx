import type { ComponentType, ReactNode } from 'react';
import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { BandeauAbonnement } from '../components/Abonnement';
import { useTranslation } from 'react-i18next';
import { Building2, LayoutDashboard, LifeBuoy, LogOut, Menu, Users, X } from 'lucide-react';
import { peutLire, spec } from '@ibconsole/shared';
import { Icon } from '../lib/icons';
import { useLabel, setLangue } from '../lib/i18n';
import { logout, userName } from '../lib/auth';
import { useSession } from '../lib/session';
import { Logo } from '../components/ui';
import { Embleme, NomStructure } from '../components/Structure';
import { Onboarding } from '../pages/Onboarding';
import { AlerteAssistance, PastilleAssistance } from '../components/Assistance';
import { SignatureIBTech } from '../components/Signature';
import * as extensions from '../custom';
import { customNav } from '../custom';

const link = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${isActive ? 'bg-white/10 font-medium text-white' : 'text-navy-300 hover:bg-white/5 hover:text-white'}`;

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t, i18n } = useTranslation();
  const label = useLabel();
  const { me, org, switchOrg } = useSession();
  const isDirection = org?.role === spec.roles[0] || org?.role === 'ADMIN';

  return (
    <div className="flex h-full flex-col bg-navy-950 text-white">
      <div className="px-5 pt-5 pb-4"><Logo light /></div>

      {me.organisations.length > 1 ? (
        <label className="mx-4 mb-3 flex items-center gap-2">
          {org && <Embleme org={org} taille="sm" />}
          <span className="sr-only">{t('nav.switchOrg')}</span>
          <select className="w-full min-w-0 rounded-xl border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white" value={org?.slug} onChange={(e) => switchOrg(e.target.value)}>
            {me.organisations.map((o) => <option key={o.slug} value={o.slug}>{o.nom}</option>)}
          </select>
        </label>
      ) : org ? (
        <div className="mx-4 mb-3 rounded-xl bg-navy-900 px-3 py-2.5"><NomStructure org={org} light sousTitre={org.role} /></div>
      ) : null}

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" onClick={onNavigate}>
        <div className="space-y-0.5">
          <NavLink to="/" end className={link}><LayoutDashboard className="size-4" />{t('nav.dashboard')}</NavLink>
        </div>
        {spec.modules.filter((m) => spec.entities.some((e) => e.module === m.key && peutLire(e, org?.role)) || customNav.some((n) => n.module === m.key && lienAutorise(n, org?.role))).map((m) => (
          <div key={m.key}>
            <div className="mb-1 flex items-center gap-2 px-3 text-xs font-semibold text-navy-300">
              <Icon name={m.icon} className="size-3.5" />{label(m)}
            </div>
            <div className="space-y-0.5">
              {spec.entities.filter((e) => e.module === m.key && peutLire(e, org?.role)).map((e) => (
                <NavLink key={e.name} to={`/e/${e.name}`} className={link}>
                  <span className="size-1.5 rounded-full bg-current opacity-50" />
                  {i18n.language === 'en' ? e.pluralEn : e.plural}
                </NavLink>
              ))}
              {customNav.filter((n) => n.module === m.key && lienAutorise(n, org?.role)).map((n) => (
                <NavLink key={n.to} to={n.to} className={link}>
                  <span className="size-1.5 rounded-full bg-teal-300" />
                  {label(n)}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
        <div className="space-y-0.5 border-t border-white/10 pt-4">
          {isDirection && <NavLink to="/equipe" className={link}><Users className="size-4" />{t('nav.team')}</NavLink>}
          {isDirection && <NavLink to="/structure" className={link}><Building2 className="size-4" />{t('nav.structure')}</NavLink>}
          <NavLink to="/assistance" className={link}><LifeBuoy className="size-4" />{t('nav.support')}<PastilleAssistance /></NavLink>
        </div>
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 truncate text-sm">{userName()}</div>
        <div className="flex items-center justify-between">
          <div className="flex overflow-hidden rounded-lg border border-white/15 text-xs">
            {(['fr', 'en'] as const).map((l) => (
              <button key={l} onClick={() => setLangue(l)} className={`px-2.5 py-1 uppercase ${i18n.language === l ? 'bg-teal text-white' : 'text-navy-300 hover:text-white'}`}>{l}</button>
            ))}
          </div>
          <button onClick={logout} className="flex items-center gap-1.5 text-xs text-navy-300 hover:text-white"><LogOut className="size-3.5" />{t('nav.logout')}</button>
        </div>
      </div>
    </div>
  );
}

/** Liens d'un module visibles pour un rôle : écrans métier d'abord, puis listes des entités. */
function liensModule(key: string, role: string | undefined, en: boolean) {
  return [
    ...customNav.filter((n) => n.module === key && lienAutorise(n, role)).map((n) => ({ to: n.to, label: en ? n.labelEn : n.label, metier: true })),
    ...spec.entities.filter((e) => e.module === key && peutLire(e, role)).map((e) => ({ to: `/e/${e.name}`, label: en ? e.pluralEn : e.plural, metier: false })),
  ];
}

/**
 * Barre supérieure à onglets (spec.ui.navigation = 'topbar') : une ligne d'encre avec les modules,
 * une ligne claire avec les écrans du module courant. Sur mobile, le tiroir latéral reste utilisé.
 */
function Topbar() {
  const { t, i18n } = useTranslation();
  const label = useLabel();
  const location = useLocation();
  const navigate = useNavigate();
  const { me, org, switchOrg } = useSession();
  const en = i18n.language === 'en';
  const isDirection = org?.role === spec.roles[0] || org?.role === 'ADMIN';
  const modules = spec.modules.map((m) => ({ ...m, liens: liensModule(m.key, org?.role, en) })).filter((m) => m.liens.length);
  const courant = modules.find((m) => m.liens.some((l) => location.pathname === l.to || location.pathname.startsWith(`${l.to}/`)));
  const onglet = ({ isActive }: { isActive: boolean }) =>
    `flex shrink-0 items-center gap-2 border-b-[3px] px-3 py-3 text-sm font-medium transition-colors ${isActive ? 'border-teal-300 text-white' : 'border-transparent text-navy-300 hover:text-white'}`;
  return (
    <header className="sticky top-0 z-20 hidden lg:block">
      <div className="bg-navy-950 text-white">
        <div className="mx-auto flex max-w-[1400px] items-center gap-4 px-6">
          <div className="py-2.5"><Logo light /></div>
          {me.organisations.length > 1 && org ? (
            <select className="max-w-48 rounded-[var(--radius-control)] border border-white/15 bg-navy-900 px-2 py-1.5 text-sm text-white" value={org.slug} onChange={(e) => switchOrg(e.target.value)} aria-label={t('nav.switchOrg')}>
              {me.organisations.map((o) => <option key={o.slug} value={o.slug}>{o.nom}</option>)}
            </select>
          ) : org ? <span className="max-w-56"><NomStructure org={org} light /></span> : null}
          <nav className="flex min-w-0 flex-1 items-stretch gap-1 overflow-x-auto" aria-label={t('nav.menu')}>
            <NavLink to="/" end className={onglet}><LayoutDashboard className="size-4" />{t('nav.dashboard')}</NavLink>
            {modules.map((m) => (
              <button key={m.key} type="button" aria-current={courant?.key === m.key ? 'page' : undefined} onClick={() => navigate(m.liens[0]!.to)}
                className={onglet({ isActive: courant?.key === m.key })}><Icon name={m.icon} className="size-4" />{label(m)}</button>
            ))}
            {isDirection && <NavLink to="/equipe" className={onglet}><Users className="size-4" />{t('nav.team')}</NavLink>}
            {isDirection && <NavLink to="/structure" className={onglet}><Building2 className="size-4" />{t('nav.structure')}</NavLink>}
            <NavLink to="/assistance" className={onglet}><LifeBuoy className="size-4" />{t('nav.support')}<PastilleAssistance /></NavLink>
          </nav>
          <div className="flex shrink-0 items-center gap-3 text-xs">
            <span className="max-w-36 truncate text-navy-300">{userName()}</span>
            <div className="flex overflow-hidden rounded-[var(--radius-control)] border border-white/15">
              {(['fr', 'en'] as const).map((l) => (
                <button key={l} onClick={() => setLangue(l)} className={`px-2 py-1 uppercase ${i18n.language === l ? 'bg-teal text-white' : 'text-navy-300 hover:text-white'}`}>{l}</button>
              ))}
            </div>
            <button onClick={logout} className="flex items-center gap-1 text-navy-300 hover:text-white" aria-label={t('nav.logout')}><LogOut className="size-3.5" /></button>
          </div>
        </div>
      </div>
      {courant && courant.liens.length > 1 && (
        <nav className="border-b border-line bg-white" aria-label={label(courant)}>
          <div className="mx-auto flex max-w-[1400px] gap-1 overflow-x-auto px-6">
            {courant.liens.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => `shrink-0 border-b-2 px-3 py-2.5 text-sm ${isActive ? 'border-navy font-semibold text-navy-950' : 'border-transparent text-ink-soft hover:text-navy-950'}`}>{l.label}</NavLink>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}

/**
 * Rail d'icônes + panneau (spec.ui.navigation = 'rail') : une colonne étroite d'encre avec les modules,
 * un panneau clair avec les écrans du module courant. Sur mobile, le tiroir latéral reste utilisé.
 */
function Rail() {
  const { t, i18n } = useTranslation();
  const label = useLabel();
  const location = useLocation();
  const navigate = useNavigate();
  const { me, org, switchOrg } = useSession();
  const en = i18n.language === 'en';
  const isDirection = org?.role === spec.roles[0] || org?.role === 'ADMIN';
  const modules = spec.modules.map((m) => ({ ...m, liens: liensModule(m.key, org?.role, en) })).filter((m) => m.liens.length);
  const courant = modules.find((m) => m.liens.some((l) => location.pathname === l.to || location.pathname.startsWith(`${l.to}/`)));
  const bouton = (actif: boolean) => `group relative flex w-full flex-col items-center gap-1 px-1 py-2.5 text-[11px] leading-tight ${actif ? 'bg-white/10 text-white' : 'text-navy-300 hover:text-white'}`;
  const trait = (actif: boolean) => (actif ? <span className="absolute inset-y-1 left-0 w-1 bg-teal-300" aria-hidden /> : null);
  return (
    <div className="sticky top-0 hidden h-dvh lg:flex">
      <nav className="flex w-[84px] flex-col items-center bg-navy-950 py-3" aria-label={t('nav.menu')}>
        <NavLink to="/" end aria-label={t('nav.dashboard')} className={({ isActive }) => bouton(isActive)}>{({ isActive }) => <>{trait(isActive)}<LayoutDashboard className="size-5" />{t('nav.dashboard')}</>}</NavLink>
        {modules.map((m) => (
          <button key={m.key} type="button" onClick={() => navigate(m.liens[0]!.to)} aria-current={courant?.key === m.key ? 'page' : undefined} className={bouton(courant?.key === m.key)}>
            {trait(courant?.key === m.key)}<Icon name={m.icon} className="size-5" /><span className="line-clamp-2 text-center">{label(m)}</span>
          </button>
        ))}
        {isDirection && <NavLink to="/equipe" className={({ isActive }) => bouton(isActive)}>{({ isActive }) => <>{trait(isActive)}<Users className="size-5" />{t('nav.team')}</>}</NavLink>}
        {isDirection && <NavLink to="/structure" className={({ isActive }) => bouton(isActive)}>{({ isActive }) => <>{trait(isActive)}<Building2 className="size-5" />{t('nav.structure')}</>}</NavLink>}
        <NavLink to="/assistance" className={({ isActive }) => bouton(isActive)}>{({ isActive }) => <>{trait(isActive)}<span className="relative"><LifeBuoy className="size-5" /><span className="absolute -top-2 -right-3"><PastilleAssistance /></span></span>{t('nav.support')}</>}</NavLink>
        <div className="mt-auto flex flex-col items-center gap-2 text-[11px] text-navy-300">
          <div className="flex overflow-hidden rounded-[var(--radius-control)] border border-white/15">
            {(['fr', 'en'] as const).map((l) => <button key={l} onClick={() => setLangue(l)} className={`px-1.5 py-0.5 uppercase ${i18n.language === l ? 'bg-teal text-white' : 'hover:text-white'}`}>{l}</button>)}
          </div>
          <button onClick={logout} className="p-2 hover:text-white" aria-label={t('nav.logout')}><LogOut className="size-4" /></button>
        </div>
      </nav>
      <aside className="flex w-[232px] flex-col border-r border-line bg-white">
        <div className="border-b border-line px-5 pt-5 pb-4">
          <Logo />
          {me.organisations.length > 1 && org ? (
            <select className="mt-3 w-full rounded-[var(--radius-control)] border border-line bg-white px-2 py-1.5 text-sm" value={org.slug} onChange={(e) => switchOrg(e.target.value)} aria-label={t('nav.switchOrg')}>
              {me.organisations.map((o) => <option key={o.slug} value={o.slug}>{o.nom}</option>)}
            </select>
          ) : org ? <div className="mt-3"><NomStructure org={org} sousTitre={org.role} /></div> : null}
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-4">
          {courant ? <>
            <div className="px-2 pb-2 text-xs font-semibold tracking-wide text-ink-soft uppercase">{label(courant)}</div>
            {courant.liens.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => `block rounded-[var(--radius-control)] px-3 py-2 text-sm ${isActive ? 'bg-pale font-semibold text-navy-950' : 'text-ink hover:bg-mist'} ${l.metier ? '' : 'text-ink-soft'}`}>{l.label}</NavLink>
            ))}
          </> : <p className="px-2 text-sm text-ink-soft">{t('nav.dashboard')}</p>}
        </div>
        <div className="border-t border-line px-5 py-3 text-xs text-ink-soft"><span className="block truncate">{userName()}</span></div>
      </aside>
    </div>
  );
}

/** Lien de menu propre au produit : `roles` (facultatif) limite son affichage à certains rôles. */
const lienAutorise = (n: object, role: string | undefined) => {
  const roles = (n as { roles?: readonly string[] }).roles;
  return !roles?.length || (!!role && roles.includes(role));
};

export function AppShell() {
  const { org } = useSession();
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  const location = useLocation();

  if (!org) {
    // Un produit peut proposer son propre écran aux comptes sans structure (ex. espace client de la console)
    const SansStructure = (extensions as { SansStructure?: ComponentType }).SansStructure;
    return SansStructure ? <SansStructure /> : <Onboarding />;
  }

  document.title = `${org.nom} · ${spec.name}`;
  // Un produit peut fournir sa propre coquille (en-tête, menu) : elle reçoit le contenu de la page
  const Coquille = (extensions as { Coquille?: ComponentType<{ children: ReactNode }> }).Coquille;
  if (Coquille) return <Coquille><BandeauAbonnement /><Outlet /><SignatureIBTech className="mt-10" /></Coquille>;
  const haut = spec.ui?.navigation === 'topbar';
  const rail = spec.ui?.navigation === 'rail';
  return (
    <div className={haut ? 'min-h-dvh' : rail ? 'min-h-dvh lg:grid lg:grid-cols-[316px_1fr]' : 'min-h-dvh lg:grid lg:grid-cols-[264px_1fr]'}>
      {haut ? <Topbar /> : rail ? <Rail /> : <aside className="sticky top-0 hidden h-dvh lg:block"><Sidebar /></aside>}

      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3 lg:hidden">
        <NomStructure org={org} sousTitre={spec.name} />
        <button className="btn-ghost px-2" aria-label={t('nav.menu')} onClick={() => setOpen(true)}><Menu className="size-5" /></button>
      </header>
      {open && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[85%] max-w-xs shadow-2xl">
            <button className="absolute top-4 right-3 z-10 rounded-lg p-1.5 text-navy-300 hover:text-white" aria-label="Fermer" onClick={() => setOpen(false)}><X className="size-5" /></button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <main key={location.pathname} className={`mx-auto w-full px-4 py-6 md:px-8 ${haut ? 'max-w-[1400px] md:py-8' : 'max-w-6xl md:py-10'}`}>
        <BandeauAbonnement />
        <Outlet />
        <SignatureIBTech className="mt-10" />
      </main>
      <AlerteAssistance />
    </div>
  );
}
