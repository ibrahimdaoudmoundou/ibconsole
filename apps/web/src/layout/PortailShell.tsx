/** Interface de l'espace externe : barre simple, pas de menu métier. */
import { SignatureIBTech } from '../components/Signature';
import { Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { LogOut } from 'lucide-react';
import { setLangue } from '../lib/i18n';
import { logout, userName } from '../lib/auth';
import { useSession } from '../lib/session';
import { Logo } from '../components/ui';
import { spec } from '@ibconsole/shared';
import { NomStructure } from '../components/Structure';

export function PortailShell() {
  const { t, i18n } = useTranslation();
  const { me, org, switchOrg } = useSession();
  const location = useLocation();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          {org ? <NomStructure org={org} sousTitre={spec.name} /> : <Logo />}
          <div className="flex items-center gap-2">
            <div className="flex overflow-hidden rounded-lg border border-line text-xs">
              {(['fr', 'en'] as const).map((l) => (
                <button key={l} onClick={() => setLangue(l)} className={`px-2.5 py-1 uppercase ${i18n.language === l ? 'bg-navy-950 text-white' : 'text-ink-soft'}`}>{l}</button>
              ))}
            </div>
            <button onClick={logout} className="btn-ghost px-2 py-1 text-xs" aria-label={t('nav.logout')}><LogOut className="size-4" /></button>
          </div>
        </div>
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 pb-3 text-sm">
          <span className="truncate text-ink-soft">{userName()}</span>
          {me.organisations.length > 1 ? (
            <select aria-label={t('nav.switchOrg')} className="input w-auto max-w-[60%] py-1 text-sm" value={org?.slug} onChange={(e) => switchOrg(e.target.value)}>
              {me.organisations.map((o) => <option key={o.slug} value={o.slug}>{o.nom}</option>)}
            </select>
          ) : <span className="truncate font-medium text-navy-950">{org?.nom}</span>}
        </div>
      </header>
      <main key={location.pathname} className="mx-auto w-full max-w-3xl px-4 py-6">
        <Outlet />
      </main>
      <SignatureIBTech />
    </div>
  );
}
